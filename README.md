# Ghost User

**One seat. Two confirmations.** Two people book the last cinema ticket at the same time. Each sees a perfectly good receipt. Only someone checking both receipts against the seat count can see what went wrong.

Ghost User runs a local cinema checkout in Chromium. An Omega crew compares what customers see with what the store actually saved, asks Tirion for a repair and challenges the result with fresh journeys. All purchases are simulated.

| Journey | What must hold | Control |
| --- | --- | --- |
| Last seat | Only one of two simultaneous buyers gets a ticket | With two seats available, both should succeed |
| Lost connection | A retry after losing a receipt must recover the saved order | If the request never arrived, retrying must create an order |
| Group discount | GROUP takes $6 off when the final basket contains three or more tickets | Check the exact threshold and a basket without the code |
| Repeat purchases | Repeated clicks, reloads and copied tabs must preserve one purchase intent | A second booking for a friend should go through |

Built with Tirion and Omega. Codex helped with research, integration, interface design, debugging and validation.

## Inspect a live rehearsal

![Ghost User report showing the same customer journey before and after the proposed change](evidence/morning.png)

In the [live recovery rehearsal](evidence/recovery.jsonl) the original checkout failed 17 of 30 journeys. The supervisor killed the process after the analyst and engineer finished. Event 72 records the restart at the first retest. Neither call repeated. The first repair still failed eight journeys. The reviewer revised the failing rules and the result passed 30 retests and 15 held-out journeys. A proposed guest journey failed validation and was held. Twelve additional deterministic journeys ran. This short rehearsal is separate from the six-hour run.

The $300 in the screenshot sums positive differences across independent simulated tests. The two $6 undercharges are visible separately in Frank’s journeys. The totals measure the fixture during this run. They do not estimate actual losses.

The [Tirion development record](evidence/tirion.jsonl) lists selected successful file writes before integration, review and formatting. The fixture on this branch deliberately retains the original faults. Each run saves its proposed repair separately as `candidate.js`.

## Run a rehearsal

Use Linux with Node 22.18+ and Chromium. We tested Node 24.22.3. Set `CHROMIUM_PATH` if your executable is outside `/usr/bin/chromium`.

```sh
npm ci
npm test
npm run shift -- --id walkthrough
npm run report -- walkthrough
```

The report is served locally on port 3000. You can also open `runs/walkthrough/index.html` directly. Start with **Last seat**, compare the buyers’ receipts and switch to the two-seat control. Under **Lost connection**, select the offline step to see whether a booking was saved before the retry. Expand **Checkout screenshots** for both versions. The device switch changes viewport size.

Playwright intercepts the fixture requests locally. Repeat purchases share browser storage between tabs of one fresh context. The other journeys use a fresh in-memory reservation service. For a race, two separate browser contexts reach a barrier after reading availability. The service can check the original snapshot or check inventory at the point it writes the order. This models a specific concurrency bug in one process. It does not connect to production shops, databases or payment processors.

The default run uses a checked-in reference patch, explicitly marked offline. The browser interactions and assertions still execute. For a live run install the [Tirion CLI](https://www.tirioncode.com/docs/) at `~/.local/bin/tirion` and bind a Gemini credential securely as `GEMINI_API_KEY`. Numbered bindings 1–6 are supported, with `GHOST_KEY` selecting a slot. Never commit a credential. A shared project may have one quota across all its keys.

```sh
npm run shift -- --id live-check --live
npm run shift -- --id overnight --live --minutes 365
```

Use a fresh ID for each experiment. A repeated ID resumes only when the configuration and source fingerprint match. Live mode uses one Gemini request per Tirion invocation with a $0.50 estimated session limit. Billing depends on the provider. Missing or invalid proposals stay held. The run never silently substitutes the reference patch for a failed live call.

## How Ghost User decides

1. The scout plays 15 scenarios at two viewport sizes. Expected results come from purchase intent, seat capacity, the final basket and the promotion terms. Tests check identities, amounts, quantities and receipts independently.
2. An Omega analyst calls Tirion to diagnose the captured traces. An engineer uses that diagnosis and the source to propose one JavaScript guard and three policy choices for this fixture.
3. A parser reconstructs a restricted lookup and early return. The verifier accepts only known policy values. If retests fail, the reviewer gets one attempt to revise the failing fields. Fields that passed are locked. A malformed first proposal may also receive one revision. A candidate must pass the full suite and 15 held-out paths including larger groups and repeated outages.
4. The extended shift rotates through all four families. In live mode a director asks Tirion for a guest retry journey each hour. Only validated actions can run. Rejected journeys are logged and deterministic exploration continues.
5. Review the report, candidate and UTC event log. No automated merge is performed. To check an independently committed candidate, run `npm run gate -- RUN_ID FULL_COMMIT_SHA`. It requires the exact tested bytes in `fixture/book.js` and a successful SonarQube Cloud check on that commit in this GitHub repository. Missing, neutral and stale results block approval. The submission also requires a passing gate on main.

## Pull the plug

Run this separately from the uninterrupted overnight session.

```sh
npm run shift -- --id unplug --pause-before trial
# After READY, kill the node process in another terminal, then restart
npm run shift -- --id unplug
```

The pause occurs after the engineer's durable checkpoint. The automated test pauses later, before final verification. Terminate the first process before relaunching. For an automated SIGKILL and restart run `node --test test/recovery.test.mjs`. Check `runs/unplug/events.jsonl` for the resume event and one start per completed operation. The Omega workflow journal records checkpoints and SQLite stores receipts for completed steps and individual browser journeys. Uncertain paid operations are held rather than sent again.

Keep local run folders private. They contain Tirion working files. Export only reviewed evidence for submission.
