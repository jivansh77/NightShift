import {
  FileWorkflowRunStore,
  workflowRunStoreToolJournal,
  AgentWorkflowRunner,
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
import { checkTabs } from './two-tabs.mjs';
import { consult } from '../src/tirion.mjs';

export async function investigate(browser, adapters, live, dir) {
  const tools = new ToolRegistry();
  const traces = [];
  const run = async (refresh) => {
    for (const [app, adapter] of Object.entries(adapters)) {
      const trace = await checkTabs(browser, adapter, refresh);
      traces.push({ app, ...trace });
      console.log(
        app,
        refresh ? 'refresh ' + refresh : 'no refresh',
        trace.ok ? 'PASS' : 'LOST WRITE',
        trace.actual,
      );
    }
    return { content: JSON.stringify(traces) };
  };
  const agent = {
    id: 'investigator',
    name: 'investigator',
    model: 'tirion',
    instructions: 'Choose a control experiment.',
    tools: [],
  };
  let decision;
  const provider = {
    id: 'tirion',
    supports: ['text'],
    async generate() {
      const prompt = `You are debugging one lost update across tabs of the same app. Both tabs opened before either wrote. Each submitted a different item. After A saves, you can refresh exactly one tab before B saves. Which tab should refresh first to test whether a stale view caused the loss? Reply only A or B. Browser traces: ${JSON.stringify(traces)}`;
      const reply = live ? await consult(prompt, dir) : null;
      const answer = reply?.text?.trim();
      const valid = answer === 'A' || answer === 'B';
      decision = {
        source: valid ? 'Tirion' : 'fixed order',
        first: valid ? answer : 'B',
        session: reply?.session,
        reason: live && !valid ? (reply?.reason ?? 'Invalid choice') : undefined,
      };
      return { content: decision.first };
    },
  };
  const operations = {
    reproduce: () => run(null),
    hypothesis: () => run(decision.first),
    contrast: () => run(decision.first === 'B' ? 'A' : 'B'),
  };
  for (const [name, execute] of Object.entries(operations)) {
    tools.register(tool({ name, description: name, inputSchema: {}, execute }));
  }
  const step = (name) => toolStep(name, name, { arguments: {} });
  const workflow = defineWorkflow({
    id: 'two-tabs',
    name: 'Two tabs',
    steps: [
      inputStep(),
      step('reproduce'),
      agentStep('investigator', agent, { input: 'Inspect {{nodes.reproduce.content}}' }),
      step('hypothesis'),
      step('contrast'),
      outputStep('final', { inputFrom: 'nodes.contrast.content' }),
    ],
  }).workflow;
  const runtime = new OmegaRuntime({ tools, providers: new ProviderRegistry().register(provider) });
  const runner = new AgentWorkflowRunner({
    runtime,
    agents: [agent],
    journal: workflowRunStoreToolJournal(new FileWorkflowRunStore(dir + '/omega.json'), 'tabs'),
  });
  const result = await runner.run(workflow, { input: { task: 'Check both writes survive' } });
  if (result.status !== 'succeeded' || traces.length !== 3 * Object.keys(adapters).length)
    throw Error('Incomplete two-tab comparison');
  return { decision, traces };
}
