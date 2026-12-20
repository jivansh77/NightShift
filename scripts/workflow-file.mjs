import { readFileSync } from 'node:fs';
export function workflowFile() {
  const parts = [
    'web/server/two-tabs.mjs',
    'web/server/connect.mjs',
    'web/server/fix.mjs',
    'scripts/repair-repo.mjs',
  ];
  const worker = parts
    .map((path) =>
      readFileSync(new URL('../' + path, import.meta.url), 'utf8')
        .split('\n')
        .filter((line) => !line.startsWith('import ') || !line.includes(" from '."))
        .join('\n'),
    )
    .join('\n');
  if (worker.includes('${{')) throw Error('Unexpected workflow template');
  return `name: Ghost User list repair
on:
  workflow_dispatch:
permissions:
  contents: write
  pull-requests: write
jobs:
  verify:
    if: github.ref == 'refs/heads/main'
    runs-on: ubuntu-latest
    timeout-minutes: 5
    steps:
      - uses: actions/checkout@v4
        with:
          persist-credentials: false
      - uses: actions/setup-node@v4
        with:
          node-version: 24
      - name: Install the isolated repair tool
        working-directory: \${{ runner.temp }}
        run: |
          npm install --ignore-scripts --no-audit --no-fund acorn@8.19.2 playwright-core@1.66.1
          cat > repair.mjs <<'GHOST_SCRIPT'
${worker
  .split('\n')
  .map((line) => '          ' + line)
  .join('\n')}
          GHOST_SCRIPT
      - name: Reproduce, patch in memory, retest and open a draft
        env:
          CHROMIUM_PATH: /usr/bin/google-chrome
          GH_TOKEN: \${{ github.token }}
        run: node "$RUNNER_TEMP/repair.mjs" --repo "$GITHUB_WORKSPACE" --publish
`;
}
