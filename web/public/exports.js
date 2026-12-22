const get = (id) => document.getElementById(id);

function summary(item) {
  if (!item.original) return 'A focused test for this page at the recorded screen size.';
  const prefix =
    item.original > item.steps.length
      ? 'Reduced from ' + item.original + ' to ' + item.steps.length + ' steps. '
      : '';
  return (
    prefix +
    (item.confirmed
      ? 'Reproduced in a fresh browser on the sample app.'
      : 'Uses the shortest matching sequence observed in this run. No extra writes were sent.')
  );
}

function details(item, site) {
  const command = 'npx playwright test ' + item.filename;
  const commands = ['npm install -D @playwright/test', 'npx playwright install chromium'];
  if (!item.sample) {
    const url = site?.url ?? 'https://staging.example.com/page';
    commands.push("export GHOST_URL='" + url + "'");
    if (item.writes) commands.push('export GHOST_ALLOW_WRITES=1');
  }
  commands.push(command);
  if (item.paired) commands.push('GHOST_FIXED=1 ' + command);
  get('specCommand').textContent = commands.join('\n');
  get('specHelp').textContent = item.sample
    ? 'Save the file in a Node project. It includes the broken sample and should fail on the first run.'
    : 'Save the file in your test folder. Replace the example URL with your full staging page. Review selectors and use disposable data.';
  if (site) {
    get('specHelp').textContent = 'Save the test in a Node project. These commands run it against ' + site.name + '.';
    get('specExtra').textContent = 'Expect a failure while the bug is present. Use a fixed deployment to confirm the same test passes.';
    return;
  }
  let extra =
    'For CI, commit the spec and lockfile. Run npm ci, install Chromium and run the test on each pull request.';
  if (item.paired)
    extra = 'The final command runs the same test against the repaired copy. It should pass.';
  else if (item.sample)
    extra =
      'This file runs the built-in example offline. Test your own site to export a test for your project.';
  get('specExtra').textContent = extra;
}

export function showTests(cases, save, site) {
  get('specProblem').hidden = cases.length > 0;
  get('specPanel').hidden = !cases.length;
  get('regressions').hidden = false;
  if (!cases.length) return;
  const choice = get('specChoice');
  get('specPicker').hidden = cases.length === 1;
  choice.replaceChildren(...cases.map((item, i) => new Option(item.steps.join(' → '), String(i))));
  const select = () => {
    const item = cases[choice.selectedIndex];
    get('specTrace').textContent = item.steps.join(' → ');
    get('specSummary').textContent = summary(item);
    get('specText').textContent = item.spec;
    get('specSave').onclick = () => save(item.filename, item.spec, 'text/javascript');
    details(item, site);
  };
  get('specDetails').open = false;
  get('specPreview').open = false;
  choice.onchange = select;
  select();
}
