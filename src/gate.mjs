import { execFileSync } from 'child_process';

export function decideGate(checks, sha) {
  if (!/^[0-9a-f]{40}$/.test(sha)) {
    return { status: 'blocked', sha, reason: 'Invalid SHA format' };
  }

  const relevantChecks = checks.filter(
    (check) =>
      check.head_sha === sha &&
      check.app?.id === 12526 &&
      check.app?.slug === 'sonarqubecloud' &&
      check.name === 'SonarCloud Code Analysis',
  );

  if (relevantChecks.length === 0) {
    return { status: 'blocked', sha, reason: 'No matching check run found' };
  }

  // Sort by id descending to get the most recent one (monotonic)
  relevantChecks.sort((a, b) => b.id - a.id);
  const latest = relevantChecks[0];

  if (latest.status === 'completed' && latest.conclusion === 'success') {
    const title = latest.output?.title || '';
    if (title.toLowerCase().includes('not computed') || title.toLowerCase().includes('skipped')) {
      return { status: 'blocked', sha, reason: `Check skipped or not computed: ${title}` };
    }
    return { status: 'passed', sha, reason: 'Check passed successfully' };
  }

  return {
    status: 'blocked',
    sha,
    reason: `Check status: ${latest.status}, conclusion: ${latest.conclusion}`,
  };
}

export function readGate(sha) {
  if (!/^[0-9a-f]{40}$/.test(sha)) {
    return { status: 'blocked', sha, reason: 'No candidate revision' };
  }
  try {
    const url = `https://api.github.com/repos/jivansh77/NightShift/commits/${sha}/check-runs?per_page=100`;
    const output = execFileSync('/usr/bin/curl', ['-q', '-s', '-S', '-f', url], {
      encoding: 'utf8',
      maxBuffer: 1024 * 1024 * 10,
      timeout: 10000,
    });
    const data = JSON.parse(output);
    if (data.total_count !== data.check_runs?.length)
      return { status: 'blocked', sha, reason: 'Incomplete results' };
    return decideGate(data.check_runs, sha);
  } catch {
    return { status: 'blocked', sha, reason: 'Failed to fetch or parse check runs' };
  }
}
