import {
  AgentWorkflowRunner,
  FileWorkflowRunStore,
  workflowRunStoreToolJournal,
  OmegaRuntime,
  ProviderRegistry,
  ToolRegistry,
  agentStep,
  defineWorkflow,
  inputStep,
  outputStep,
  tool,
  toolStep,
} from '@future-agi/omega-core';

export async function runCrew(ledger, operations) {
  const tools = new ToolRegistry();

  ['scout', 'trial', 'verify', 'survey', 'quality', 'publish'].forEach((name) => {
    tools.register(
      tool({
        name,
        description: name,
        // Each survey job and guest call has a durable receipt. Resume from the saved counter.
        annotations: { idempotent: name === 'survey' },
        inputSchema: {},
        execute: async () => ledger.once('tool:' + name, () => operations[name]()),
      }),
    );
  });

  const analystSpec = {
    id: 'analyst',
    name: 'analyst',
    instructions: 'Triage the input and summarize it.',
    model: 'tirion',
    tools: [],
  };

  const engineerSpec = {
    id: 'engineer',
    name: 'engineer',
    instructions: 'Propose a repair based on the analyst output.',
    model: 'tirion',
    tools: [],
  };

  const reviewerSpec = {
    ...engineerSpec,
    id: 'reviewer',
    name: 'reviewer',
    instructions: 'Inspect failed retests and revise the proposal once if needed.',
  };

  const provider = {
    id: 'tirion',
    supports: ['text'],
    async generate(request) {
      const role = request.agent.id;
      const response = await ledger.once('agent:' + role, () => operations[role](request), {
        paid: operations.live,
      });
      return { content: JSON.stringify(response) };
    },
  };

  const workflow = defineWorkflow({
    id: 'ghost-user',
    name: 'Ghost User',
    steps: [
      inputStep(),
      toolStep('scout', 'scout', { arguments: {} }),
      agentStep('analyst', analystSpec, { input: 'Triage {{nodes.scout.content.summary}}' }),
      agentStep('engineer', engineerSpec, { input: 'Propose repair from {{nodes.analyst.content}}' }),
      toolStep('trial', 'trial', { arguments: {} }),
      agentStep('reviewer', reviewerSpec, { input: 'Review {{nodes.trial.content.status}}' }),
      toolStep('verify', 'verify', { arguments: {} }),
      toolStep('survey', 'survey', { arguments: {} }),
      toolStep('quality', 'quality', { arguments: {} }),
      toolStep('publish', 'publish', { arguments: {} }),
      outputStep('final', { inputFrom: 'nodes.publish.content' }),
    ],
  }).workflow;

  const runtime = new OmegaRuntime({
    tools,
    providers: new ProviderRegistry().register(provider),
  });

  const runner = new AgentWorkflowRunner({
    runtime,
    agents: [analystSpec, engineerSpec, reviewerSpec],
    journal: workflowRunStoreToolJournal(new FileWorkflowRunStore(ledger.dir + '/omega.json'), 'ghost'),
    onEvent: async (event) => {
      if (event.kind === 'workflow.checkpointed') {
        ledger.set('checkpoint', event.checkpoint);
        ledger.event('checkpoint', {
          next: event.checkpoint.nextNodeIds,
          step: event.checkpoint.superstep,
        });
        ledger.exportLog();
        await operations.checkpoint?.(event.checkpoint);
      }
    },
  });

  const outcome = ledger.get('outcome');
  if (outcome) {
    return outcome;
  }

  const checkpoint = ledger.get('checkpoint');
  let result;
  if (checkpoint) {
    ledger.event('resumed', { next: checkpoint.nextNodeIds });
    result = await runner.resume(workflow, { input: checkpoint.state.input }, { checkpoint });
  } else {
    result = await runner.run(workflow, { input: { task: 'checkout' } });
  }

  if (result.status !== 'succeeded') {
    throw new Error(`Workflow failed with status: ${result.status}`);
  }

  ledger.set('outcome', result.output);
  ledger.event('completed');
  ledger.exportLog();
  return result.output;
}
