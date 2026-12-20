import {
  AgentWorkflowRunner,
  OmegaRuntime,
  ProviderRegistry,
  ToolRegistry,
  agentStep,
  toolStep,
  defineWorkflow,
  inputStep,
  outputStep,
  tool,
} from '@future-agi/omega-core';
import { getVercelOidcToken } from '@vercel/oidc';
import { run } from './runner.mjs';

async function infer(prompt) {
  if (process.env.GEMINI_API_KEY) {
    const result = await fetch(
      'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.1-flash-lite:generateContent',
      {
        method: 'POST',
        headers: { 'x-goog-api-key': process.env.GEMINI_API_KEY, 'content-type': 'application/json' },
        signal: AbortSignal.timeout(9500),
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { maxOutputTokens: 350, temperature: 0.2 },
        }),
      },
    );
    if (!result.ok) throw Error('Model unavailable ' + result.status);
    return (await result.json()).candidates[0].content.parts.at(-1).text.trim();
  }
  const token = await getVercelOidcToken();
  const response = await fetch('https://ai-gateway.vercel.sh/v1/chat/completions', {
    method: 'POST',
    headers: { authorization: 'Bearer ' + token, 'content-type': 'application/json' },
    signal: AbortSignal.timeout(9500),
    body: JSON.stringify({
      model: 'google/gemini-2.5-flash-lite',
      max_tokens: 120,
      temperature: 0.2,
      messages: [{ role: 'user', content: prompt }],
    }),
  });
  if (!response.ok) throw Error('Model unavailable ' + response.status);
  return (await response.json()).choices[0].message.content.trim();
}
const labels = {
  list: ['Save in two tabs', 'Refresh A', 'Refresh B'],
  duplicate: ['Buy once', 'Double click', 'Retry after reload'],
  explore: ['Open page', 'Follow visible links', 'Narrow screen'],
};
async function decide(call, prompt, parse, fallback) {
  try {
    return { text: parse(await call(prompt)), source: 'Gemini' };
  } catch (error) {
    return {
      text: fallback,
      source: 'Rules',
      reason: error.message.startsWith('Model unavailable') ? error.message : 'No valid model response',
    };
  }
}
export async function investigate(options, history, execute = run, call = infer) {
  const kind = options.kind;
  const previous = history
    .slice(-2)
    .map((row) => row.tests.map((r) => ({ visitor: r.visitor, status: r.status })));
  const tools = new ToolRegistry();
  const step = { started: new Date().toISOString(), tests: [] };
  const available = options.plans;
  const target = available[history.length % available.length];
  const lastFailure = history.at(-1)?.tests.find((r) => r.status !== 'pass');
  const retry = labels[kind].indexOf(lastFailure?.visitor);
  const fallback = String(available.includes(retry) ? retry : target);
  const agents = ['planner', 'reviewer'].map((id) => ({
    id,
    name: id,
    instructions: 'Work only from the supplied test summaries',
    model: 'gateway',
    tools: [],
  }));
  const provider = {
    id: 'gateway',
    supports: ['text'],
    async generate({ agent }) {
      if (agent.id === 'planner') {
        const choices = available.map((i) => i + ' ' + labels[kind][i]).join(', ');
        const recommendation = history.at(-1)?.advice;
        step.planner =
          recommendation && available.includes(recommendation.next)
            ? { text: String(recommendation.next), source: 'Tirion' }
            : await decide(
                call,
                'Choose a useful next visitor to reproduce or isolate the failed UI journey. Reply with only one integer from ' +
                  choices +
                  '. Recent browser results ' +
                  JSON.stringify(previous),
                (answer) => {
                  if (!available.some((i) => String(i) === answer)) throw Error('Invalid visitor');
                  return answer;
                },
                fallback,
              );
        return { content: step.planner.text };
      }
      const summary = step.tests;
      const bad = summary.filter((test) => test.status !== 'pass').length;
      step.reviewer = await decide(
        call,
        'Give one concrete developer action in under 28 words. Include the measured issue if available. Do not invent causes. ' +
          JSON.stringify(summary),
        (answer) => {
          if (!answer || answer.length > 360) throw Error('Invalid note');
          return answer;
        },
        bad + ' of ' + step.tests.length + ' checks need review.',
      );
      return { content: step.reviewer.text };
    },
  };
  tools.register(
    tool({
      name: 'browser',
      description: 'Execute approved journeys in Chromium',
      inputSchema: {},
      execute: async () => {
        const plans = history.length
          ? Array.from(new Set([Number(step.planner.text), target]))
          : available;
        const mobile = history.length % 2 ? !options.mobile : options.mobile;
        step.device = mobile ? 'Phone' : 'Desktop';
        let visitor;
        await execute(
          { ...options, mobile, plans },
          (event) => {
            if (event.type === 'plan') visitor = labels[kind][availableIndex(kind, event.plan)];
            if (event.type === 'result') {
              const r = event.result;
              step.tests.push({
                visitor,
                status: r.status ?? (r.ok ? 'pass' : 'lost entry'),
                expected: r.expected?.length ?? r.expected,
                actual: r.actual?.length ?? r.actual,
                findings: r.issues?.length,
                reasons: r.observations?.flatMap((row) =>
                  row.issues.map((reason) => reason.slice(0, 70)),
                ),
              });
            }
          },
          AbortSignal.timeout(33000),
        );
        if (!step.tests.length) throw Error('No completed tests');
        return { count: step.tests.length };
      },
    }),
  );
  const flow = defineWorkflow({
    id: 'watch',
    name: 'Night watch',
    steps: [
      inputStep(),
      agentStep('planner', agents[0], { input: 'Plan from previous checks' }),
      toolStep('browser', 'browser', { arguments: {} }),
      agentStep('reviewer', agents[1], { input: 'Review {{nodes.browser.content.count}} results' }),
      outputStep('final', { inputFrom: 'nodes.reviewer.content' }),
    ],
  }).workflow;
  const runtime = new OmegaRuntime({ tools, providers: new ProviderRegistry().register(provider) });
  const result = await new AgentWorkflowRunner({ runtime, agents }).run(flow, {
    input: { task: 'staging QA' },
  });
  if (result.status !== 'succeeded' || !step.reviewer) throw Error('Investigation incomplete');
  step.finished = new Date().toISOString();
  return step;
}
function availableIndex(kind, plan) {
  if (kind === 'duplicate')
    return ['buy', 'double', 'reload'].indexOf(plan.length === 3 ? 'reload' : plan[0]);
  return (kind === 'list' ? [null, 'A', 'B'] : ['landing', 'navigation', 'narrow']).indexOf(plan);
}
