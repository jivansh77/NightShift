export async function reviewLoop({ candidate, verify, send, gate, revise }) {
  let code = candidate;
  const history = [];
  let sha = null;

  while (true) {
    if (!(await verify(code))) {
      return { status: 'held', reason: 'Verification failed', history };
    }

    const { sha: nextSha, url } = await send(code, sha);
    const gateResult = await gate(nextSha);

    const entry = { sha: nextSha, url, gate: gateResult };
    history.push(entry);
    sha = nextSha;

    if (gateResult.status === 'passed') {
      return { status: 'ready', history };
    }

    if (gateResult.status !== 'failed' || history.length > 1) {
      return { status: 'held', reason: 'Gate blocked', history };
    }

    const next = gateResult.issues?.length && (await revise(code, gateResult.issues));
    if (!next || next === code) return { status: 'held', reason: 'No safe revision', history };
    code = next;
  }
}
