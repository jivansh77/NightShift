# Running Ghost User

From the repository root, run `npm ci` and `npm test`. We tested on Linux with Node 24.22.3 and Chromium. The default run works offline after installation. A run ID identifies a saved experiment, so pick a new one when you change the code or options.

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

Run the following in a separate shell from the overnight shift.

```sh
node src/shift.mjs --id unplug --pause-before trial &
pid=$!
```

Wait for `READY`. The engineer’s result is now saved. In the same shell, run

```sh
kill -KILL "$pid"
wait "$pid" || true
node src/shift.mjs --id unplug
npm run report -- unplug
```

For a live rehearsal, add `--live` to both Node commands. The Omega journal holds the workflow checkpoint. SQLite holds individual results. Look for the resume event in `runs/unplug/events.jsonl` and one start for each completed agent call. The automated recovery test kills the runner later, just before final verification.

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

[The hosted report](https://ghost-user-nightshift.vercel.app/) is a static replay. It combines four desktop examples from the original cinema run with a later, independent two-tab test. Download the underlying results from **Run evidence**. Replay timing is illustrative. The evidence records the actual shift timestamps.

Run `npm run report-data` to recreate `report/results.js` from the reviewed snapshots in `evidence/`. This checks the overnight log and the recorded outcomes. Serve only the `report/` folder, for example with `python3 -m http.server 3145 --bind 127.0.0.1 --directory report`. The Vercel production deployment uses that folder and no build step. It has no backend, API keys or access to run directories. Changes to the repository don't automatically redeploy it.

## Recover an interrupted survey

Run the original command again with the same ID, options and source. Omega can restart the survey tool. The local ledger keeps completed jobs and paid calls. A browser action interrupted before its result is saved may run again in a fresh test context. Check the event log for `resumed` before describing a run as uninterrupted. `node --test test/survey.test.mjs` kills a workflow during a simulated survey to exercise this path.
