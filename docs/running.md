# Running Ghost User

## Start in the browser

Open [Ghost User](https://ghost-user-nightshift.vercel.app/). You can try all three sample apps without a repository, account or API key. A *visitor* is one sequence of browser actions. A *shift* runs the visitors you select.

1. Click **Watch a repair**. The first two Field Notes tests lose a note. The third refreshes the second tab before it saves and keeps both notes. Scroll to the two screenshots. A passing repair shows two notes and six successful retests on a copy. You can [open a draft PR separately](#repair-a-separate-repository).
2. Select **Sample app** and **Luna Cinema · Checkout**. Keep the three visitors selected, choose **Now · watch live**, then **Start Night Shift**. The patient buyer saves one order. The other two each save two. Click a failed row and **Replay steps**. Each visitor gets a fresh checkout.
3. Change **Test site** to **Fern Park · Visitor site** and start another live shift. The first page opens. The Help link returns 404 and the page extends 94 pixels beyond a narrow screen. **Review** means inspect the finding. Ghost User does not change these pages.
4. To try the agents, leave Fern Park selected and choose **Rehearsal · two rounds**. Allow repeated tests and start the shift. Once the scheduled report appears, close the tab. Return to the homepage in the same browser profile after about a minute. Look above the form for **2 / 2 rounds**, the devices tested and who planned and reviewed each round. Use **Refresh** if the second round is still running.

**Where did my results go?** The live preview belongs to the current tab. Download it before starting another live test. The scheduled report appears above the form on the homepage. [Morning report](https://ghost-user-nightshift.vercel.app/morning.html) always opens the recorded cinema experiment. [Playground](https://ghost-user-nightshift.vercel.app/lab.html) lets you change the cinema rules yourself. Try one seat, then two, and click **Run both checkouts** each time. The repair should still allow two legitimate bookings.

For your own app, follow [site verification](#run-a-hosted-check) or [test localhost](#check-your-own-staging-app).

## Run the cinema locally

Use Linux with Node 22.18 or newer, npm and Chromium. We tested with Node 24.22.3. Set `CHROMIUM_PATH` if the executable is outside `/usr/bin/chromium`. Run from the repository root.

```sh
npm ci
npm run shift -- --id first-show
npm run report -- first-show
```

Open [the local report](http://127.0.0.1:3000) and look for **Offline reference**, 17 original failures, 30 passed retests and 15 new paths passed. The report server only serves this cinema run. Stop it with Ctrl+C. The browser tests run locally and use the included repair. **Awaiting candidate commit** means the local code has no proposed commit for SonarQube to check.

Reuse an ID to resume the same job. For a fresh run, change the ID in both commands. Changing the code or options under a saved ID causes `Drift detected`. Run `npm test` for the local suite and `npm run evidence` to check the archived six-hour log.

## Generate a repair

Install [Tirion](https://www.tirioncode.com/docs/) at `~/.local/bin/tirion` and supply `GEMINI_API_KEY` through your environment. Numbered slots `GEMINI_API_KEY1` through `GEMINI_API_KEY6` also work. Set `GHOST_KEY` to select a slot. Keys on the same project may share a quota.

```sh
npm run shift -- --id matinee --live --minutes 1
npm run report -- matinee
```

The report listens on port 3000. Set `PORT` if it’s taken. Open **Overnight exploration** to compare the guest’s original booking with the proposed repair.

For a full shift, keep the machine running and use a separate ID.

```sh
npm run shift -- --id overnight --live --minutes 365
```

Each Tirion call allows one model request with an estimated $0.50 session limit. Actual billing depends on the provider. A guest can propose a new sequence each hour. An invalid sequence gets one revision. If a call’s outcome is unknown after a crash, the runner holds it for review. A missing live patch never silently switches to the offline reference.

## Reproduce the crash

Use a new ID for each rehearsal. In a Bash terminal at the repository root, start a separate offline run and pause it just before the first retest.

```sh
id="unplug-$(date +%s)"
node src/shift.mjs --id "$id" --pause-before trial &
pid=$!
```

Wait for `READY`. The engineer’s result is now saved. In the same shell, run

```sh
kill -KILL "$pid"
wait "$pid" || true
node src/shift.mjs --id "$id"
grep -E '"kind":"resumed"|"kind":"started".*"key":"agent:engineer"|"kind":"completed"' "runs/$id/events.jsonl"
npm run report -- "$id"
```

The three matching log lines should show a single engineer start, a resume at `trial` and a completed workflow. Omega saves the next step and SQLite stores completed results. For a Tirion rehearsal, add `--live` to both Node commands. A separate automated test, `node --test test/recovery.test.mjs`, kills a worker later, just before final verification.

## Review a candidate

The generated file is `runs/<id>/candidate.js`. To check a separately committed repair, supply a full commit ID that exists locally and on GitHub.

```sh
npm run gate -- matinee FULL_COMMIT_SHA
```

You can also pass `--candidate-sha FULL_COMMIT_SHA` when starting a shift. Omega checks the candidate after browser exploration. It blocks approval if the local suite or extended checks fail, if the committed `fixture/book.js` differs from the tested bytes, or if GitHub has no successful SonarQube Cloud check for that commit. With no candidate commit, the report shows that review is pending. Ghost User never merges code.

The repository’s own quality gate covers the project on `main`. An individual repair needs its own check. The gate reader currently targets `jivansh77/NightShift`.

## What the browser tests simulate

Playwright intercepts requests locally. Each journey starts with empty storage. Repeat purchases share a browser context between tabs. The other tests use an in-memory reservation service. For the race, two separate browser contexts both read the same availability before either writes an order. This lets us reproduce a particular race on demand.

The report adds up positive differences across independent simulated purchases. Its $300 figure in the rehearsal includes both devices. The two $6 undercharges appear separately under Frank’s group discount tests.

Keep the run folders private. They include Tirion’s working files. The [development record](../evidence/tirion.jsonl) lists selected file writes before review, integration and formatting.

## Reproduce the two-tab experiment

Run `npm run field` from the project root. This needs Chromium, the development dependencies and access to raw.githubusercontent.com through `/usr/bin/curl`. The harness downloads the HTML and app script from a pinned TodoMVC commit and verifies both SHA-256 digests. It serves them to Chromium with local npm dependencies. All other browser requests are blocked. The test uses a separate empty browser context for each comparison.

The shared test opens two tabs before either saves. It records storage after each operation and inspects the result in a freshly opened tab. TodoMVC writes asynchronously, so the adapter waits until it can read the submitted title in storage before moving on. The cinema adapter checks order IDs. To try another app, implement `expected`, `mount`, `open`, `submit`, `stored` and `read` following [these examples](../field/adapters.mjs), then pass the adapter to [the investigator](../field/investigate.mjs).

Omega runs the initial test and both refresh controls. With `npm run field -- --live`, Tirion sees the initial results and chooses which control to try first. The other control always runs. Without a model response, the first control defaults to B and the result records the reason. Read `runs/field.json` for the latest traces. A lost write is an experimental observation, so inspect the `ok` and `missing` fields even when the command succeeds.

## Share the morning report

[The hosted report](https://ghost-user-nightshift.vercel.app/morning.html) is a static replay. It combines four desktop examples from the original cinema run with a later, independent two-tab test. Download the underlying results from **Run evidence**. Replay timing is illustrative. The evidence records the actual shift timestamps.

Run `npm run report-data` to recreate `report/results.js` from the reviewed snapshots in `evidence/`. This checks the overnight log and the recorded outcomes. For a report-only preview use `npx http-server report -a 127.0.0.1 -p 3145`. The full site adds the hosted runner described below.

## Recover an interrupted survey

Run the original command again with the same ID, options and source. Omega can restart the survey tool. The local ledger keeps completed jobs and paid calls. A browser action interrupted before its result is saved may run again in a fresh test context. Check the event log for `resumed` before describing a run as uninterrupted. `node --test test/survey.test.mjs` kills a workflow during a simulated survey to exercise this path.

## Test an independent deployment

Choose **Live sites** and select a site. The link under the selector opens the actual site. **Start Night Shift** launches a separate browser against that deployment. The visiting browser starts empty, so it cannot see your manual entries. **Sample app** uses the embedded examples instead. **Your app** keeps the private verification flow below.

Only the four exact [public installations](../web/public/sites.js) opt in to shared runs. Each must serve the expected origin-specific file at `/ghost-user.txt`. The server chooses the URL, controls and supported check. Browser requests for these sites are limited to same-origin GET and HEAD. The Field Notes repair runs on an isolated copy. TodoMVC supports diagnosis and regression tests.

To rebuild the separate static deployments from the repository root, run `npm ci`, `npm ci --prefix web` and `node scripts/build-sites.mjs`. The script prints a fresh directory under `runs/`. Deploy each child directory as a separate static project with `public` as the output folder. Use the listed domains or update the registry before building both the sites and runner. The build checks the upstream TodoMVC HTML and script digests, bundles local dependencies and includes their licenses.

## Run a hosted check

1. Open [Ghost User](https://ghost-user-nightshift.vercel.app/) and paste the exact HTTPS page to test. The runner starts signed out. Use a disposable staging app with no real payments, notifications or sensitive data.
2. Download **ghost-user.txt** from the form and publish it as a static file at the root of the staging domain. In a Vite or Next app, put the file in `public/` and redeploy. Opening `https://your-host/ghost-user.txt` should display just the verification line.
3. Return in the same browser profile. Select one of the three checks, choose visitors, select phone or desktop and confirm permission for test writes. For orders, provide a CSS selector matching each saved order or a localStorage array key. The key defaults to `orders`. For a list, ensure saved text appears on the page. The controls section accepts CSS overrides.
4. Choose **Now · watch live** and start the shift. Select a visitor to replay the steps and screenshots. Save the JSON before closing the tab or starting another run. Treat downloads as private. For [scheduled shifts](#scheduled-shifts), keep the file online until the last round. Remove it to revoke new runs.

The verification line binds the staging origin to a random value kept in the visitor’s browser. Only the hash goes in the public file. Each run verifies the file again before starting Chromium. Requests use a pinned public IPv4 address and TLS for the verified hostname. A session supports same-origin GET, HEAD and POST. Redirects, third-party origins, WebSockets and service workers are blocked. The runner does not forward browser cookies or login credentials. Use a directly accessible page without a query string or fragment. Use the CLI for localhost.

The live runner streams screenshots and results to the open page. Each live run has a 46-second limit. **Explore pages and layout** checks the landing page, up to three visible same-origin links, and the landing page at 320 pixels. It checks page load status, headings, visible text and horizontal overflow. Those are review findings. A missing heading, for example, needs human judgment. Navigation uses GET and HEAD only. Use staging data even here, since some sites change state on a GET.

### Save a Playwright regression test

Run **Now · watch live**. After a supported failure, scroll to **Catch this bug next time**. Choose a failing case if several are available. Inspect the steps and code, then click **Download Playwright test**. Save the file in your Playwright test directory. Each file is a standalone test. Scheduled summaries, passing visits and inconclusive results have no download.

- **Field Notes** opens two tabs and checks that each new entry appears exactly once after reopening. The sample file contains both versions of the notebook. Run it first on the original, then with `GHOST_FIXED=1` on the proposed repair.
- **Order retries** compare the final number of orders to the starting count. A double-click and a separated retry can produce distinct tests.
- **Page exploration** targets the affected path at the observed screen size. It checks the response and the flagged content, heading or overflow. A direct page test can still fail if you remove the original link. Review whether that destination should remain available.

For a sample notebook or checkout, the runner tries shorter sequences in fresh browsers and repeats the winning case. It keeps the required purchase or both writers and the final read. For your site, Ghost User compares the visits you selected and keeps the shortest matching sequence it has evidence for. It sends no extra staging writes to minimize the test. A staging failure can depend on timing or server state. Run the download before and after your fix to confirm it reproduces.

#### Run on staging

Use Node 22 or newer. In the target repository, install the test runner once. The examples use Bash. Replace the placeholder URL with the full signed-out staging page you tested and use the filename from your download.

```sh
npm install -D @playwright/test
npx playwright install chromium
export GHOST_URL='https://staging.example.org/checkout'
GHOST_ALLOW_WRITES=1 npx playwright test ghost-duplicate-1.spec.mjs
```

The export for a real site requires `GHOST_URL` at runtime. It accepts HTTPS or local HTTP. Only order and list tests require the write flag. These tests create records. Use an isolated staging environment and reset its data between runs. The generated test does not use your Ghost User verification file. It includes your control selectors, storage key, viewport and any affected link path. Check them before sharing. The file excludes cookies, screenshots, page source from your site and verification tokens.

#### Keep it in CI

Once the test fails on the broken revision and passes on the fix, commit the spec and your updated package files. Set `GHOST_URL` to the deployment for the revision under test. Set `GHOST_ALLOW_WRITES=1` only in a trusted job with disposable data. Run these steps after that deployment is ready.

```sh
npm ci
npx playwright install --with-deps chromium
npx playwright test ghost-duplicate-1.spec.mjs
```

Sample downloads always use embedded pages. Download the test from **Your app** for a regression check against your own deployment.

### Scheduled shifts

Select **Rehearsal** for two rounds about 40 seconds apart or **Overnight** for seven rounds over six hours. This is periodic sampling. The original [overnight log](../evidence/overnight.jsonl) records a different, continuously active cinema run. Scheduled visits may create additional records. The hosted queue accepts ten new shifts per UTC day across the demo site.

Vercel Queues starts fresh browsers even with the tab closed. An Omega planner chooses an approved visitor, the browser also rotates coverage, and a reviewer summarizes results. Each new round repeats the site ownership check. A conditional write in private Vercel Blob storage claims a round before the first visit. An interrupted round with uncertain writes is held. Duplicate delivery cannot replay a completed round. **Stop future checks** leaves an already started visit free to finish.

Reports store visitor labels, outcome counts, device, origin and agent summaries. The browser holds the retrieval key in a secure HttpOnly cookie. A new scheduled run replaces the previous run in this browser. Save the report first. Scheduled reports omit screenshots and page text. The job queue carries the settings and proof needed to repeat the test. A cleanup job is scheduled after 72 hours. The sample-only share link is read-only. The model receives fixed visitor labels, outcome codes, counts and UI issue categories. The report identifies rule-based decisions when the model is unavailable.

An optional [Tirion reviewer](../scripts/relay.mjs) can send a signed-in recommendation for a sample exploration after a round. It runs separately with a deployment-specific relay credential and the private watch key. The next planner can only select a visitor already authorized for the run. No repository token or staging content goes to this relay.

## Repair a separate repository

Ghost User can repair a stale append in a small, static list with `index.html` and `app.js` at the root of a clean GitHub checkout on `main`. The parser looks for an array read from localStorage, an append in a submit or click handler and a save back to the same key. It holds unfamiliar code. It only proposes an edit when the stale-tab failure and both refresh controls match. Six desktop and phone checks must then pass. This addresses sequential stale writes. Use transactional storage for truly concurrent updates.

Run `npm ci` and `npm ci --prefix web` here. With Chromium installed and the GitHub CLI authenticated for the target repo, run

```sh
cd ../my-list
node ../NightShift/scripts/repair-repo.mjs
node ../NightShift/scripts/repair-repo.mjs --publish
```

The first command only verifies the proposed edit. The second creates a separate branch and draft PR after verifying the current base. No merge is performed. You can also [download the workflow](https://ghost-user-nightshift.vercel.app/ghost-user.yml) after a hosted repair, review it, add it to `.github/workflows/ghost-user.yml` on main and run it from Actions. The repository must permit Actions to create PRs. The workflow uses the repository’s own job token for the publication step. The website tests a copy. It never takes your GitHub token.

### Build the web deployment

Run `npm ci --prefix web` and `npm test --prefix web` to exercise the serverless browser and ownership checks. Run `npm run build-web` from the repository root to assemble the allowlisted Vercel project under a fresh `runs/vercel-*` directory. Deploy only that directory, using Node 24, no framework or build command, `npm ci --omit=dev` for installation and `public` for output. For scheduled checks, connect a private Vercel Blob store, enable Vercel Queues and configure GEMINI_API_KEY or Vercel AI Gateway for model access. Live browser checks need no AI credential. The homepage is the runner. The recorded report lives at `/morning.html`, and the checkout simulator lives at `/lab.html`.

## Check your own staging app

Use a disposable app you own or have permission to test. These checks really click buttons and create records. Use test data and turn off payments and notifications. A fresh browser context isolates local storage. It cannot undo server writes.

```sh
npm run probe -- --id notes --authorized --url http://localhost:4000 --expect "Both tasks should survive two tabs"
npm run probe -- --id shop --authorized --url http://localhost:4001 --expect "Only one order on retry" --storage orders
```

The wording selects one of two checks by keyword. The list check looks for a text field and an add button or Enter. It reopens the list after two tabs write to it, then repeats with each tab refreshed in turn. Use `--input`, `--button` and `--items` for CSS selectors if discovery fails. The order check compares a single click, a double click and a reload with retry. Give it a localStorage array key or `--items` matching one element per saved order. This assumes a retry is the same purchase. Zero observed records is inconclusive. Adjust `--settle` in milliseconds for slower pages.

The runner accepts HTTPS or local HTTP, uses a fresh signed-out browser and blocks cross-origin requests, service workers and sockets. Use an app that works without external assets. The JSON in `runs/<id>/probe.json` records the origin, expectation and observations. A failed or inconclusive check exits nonzero.

## Reduce a failure

```sh
npm run minimize -- --id shortest
node --test runs/shortest/regression.test.mjs
CHECKOUT=fixture/reference.js node --test runs/shortest/regression.test.mjs
```

The first test should fail on the original. The second should pass. With no options it reads the first recorded guest duplicate. Add `--from matinee --guest 0` to use a live survey. For up to ten actions, the reducer searches shorter subsequences first and preserves intentional purchases. It confirms the winning trace twice and writes rejected attempts to `minimal.json`.

## Open a repair for review

```sh
npm run review -- --id matinee
npm run review -- --id matinee --publish
```

Start on clean, current main. A new ID runs a live shift and can consume model quota. A completed live run reuses its candidate. The runner reconstructs the allowed edit, checks its digest and replays the standard and unseen checks. Results are cached per base and candidate. Only `--publish` pushes a separate repair branch to origin and opens a PR against jivansh77/NightShift. It needs Git push access and authenticated GitHub API access via the environment or GITHUB_TOKEN.

The PR waits for SonarQube on its head commit. A failed check with annotations on the checkout can trigger one Tirion revision, limited to two safe guard rewrites. Any change must pass the browser checks again. Unsupported issues, missing checks and failures hold the repair. Inspect `runs/<id>/review.json` and rerun the command after a timeout. The runner never merges.

## Repeat the measurements

Extended shifts add a targeted probe before each four-case rotation based on the largest failure proportion from the last 20 baseline scans. SQLite stores aggregate counts by family and run ID in separate live and offline histories under runs. A resumed shift retains its original plan.

`npm run impact` measures 90 fresh sessions and updates the playground ranking. The dollar column shows the largest observed difference for that row. Ranking uses the average absolute difference across attempts. `npm run record -- --id matinee` needs a verified Tirion repair and /usr/bin/ffmpeg with H.264 support. It samples both Chromium windows and the shared order list together, encoding six frames per playback second. For seeking, serve the report with HTTP range support, for example `npx http-server report -a 127.0.0.1`.
