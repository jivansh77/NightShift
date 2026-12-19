# Ghost User

**Two clicks. One order or two?** Max double-clicks to buy one cinema ticket. Bea books one and goes back for a friend. An overnight QA crew checks that Max pays once and Bea gets both tickets.

Ghost User runs a local cinema checkout in Chromium, compares receipts to stored orders, and asks Tirion for a small repair. No real payments or external shops are involved.

Built with Tirion and Omega. Codex helped with research, integration, interface design, debugging and validation.

## Inspect a live rehearsal

![Ghost User report showing the same customer journey before and after the proposed change](evidence/morning.png)

In the [recovery run](evidence/recovery.jsonl) the supervisor killed the process after both live agent calls. Event 40 records the restart at verification. The original fixture failed 9 of 14 journeys. The candidate passed all 14 retests and seven new paths. Phone and desktop results can differ when the confirmation changes the layout between clicks. This short run tests recovery only. It is separate from the unattended run.

The [Tirion development record](evidence/tirion.jsonl) lists successful file writes from selected build sessions. Digests describe those intermediate writes before integration, review and formatting. The launch script, browser driver, store, personas and overnight exploration were developed in those sessions. The proposed repair is isolated on the [review branch](https://github.com/jivansh77/NightShift/tree/review/ghost-user-retry). Use the feature branch to reproduce the original failure.

## Run a rehearsal

Use Linux with Node 22.18+ and Chromium. We tested Node 24.22.3. Set `CHROMIUM_PATH` if your executable is outside `/usr/bin/chromium`.

```sh
npm ci
npm test
npm run shift -- --id walkthrough
npm run report -- walkthrough
```

The report is served locally on port 3000. You can also open `runs/walkthrough/index.html` directly. Select **Max** and then **Bea**, and switch between desktop and phone. Expand the checkout screenshot to see the receipt the customer saw. Each scenario uses a fresh browser context. The store is a local test fixture served by Playwright request interception. Its persistent order list uses local storage shared by same-origin tabs. The fixture does not model concurrent server transactions or payment processors.

The default run uses a checked-in reference patch, explicitly marked offline. The browser interactions and assertions still execute. For a live run install the [Tirion CLI](https://www.tirioncode.com/docs/) and bind a Gemini credential securely as `GEMINI_API_KEY`. Numbered bindings 1–6 are supported, with `GHOST_KEY` selecting a slot. Never commit a credential. A shared project may have one quota across all its keys.

```sh
npm run shift -- --id live-check --live
npm run shift -- --id overnight --live --minutes 365
```

Use a fresh ID for each experiment. A repeated ID resumes only when the configuration and source fingerprint match. Live mode uses one Gemini request per Tirion invocation with a $0.50 estimated session limit. Billing depends on the provider. Missing or invalid proposals stay held. The run never silently substitutes the reference patch for a failed live call.

## How Ghost User decides

1. The scout plays seven behaviors on two viewport sizes. The expected order IDs come from purchase intent, independently of the number of clicks. A retry keeps its intent. **Start another booking** creates a new one.
2. Omega passes evidence to an analyst, which calls Tirion to compare retries with intentional purchases. A second Omega agent asks Tirion for a small edit to the booking function.
3. A JavaScript parser checks the proposal. Only a restricted lookup and early return are reconstructed. The verifier replays the original journeys plus seven unseen combinations, including group bookings. Tests check stored IDs, amounts, quantities and on-screen confirmation. A patch that drops a genuine second booking fails.
4. The extended shift exercises different sequences of tabs, refreshes, retries and repeated purchases. In live mode a director asks Tirion for a new guest each hour. Only validated actions can run. Rejected journeys are logged and deterministic exploration continues.
5. Review the report, candidate and UTC event log. No automated merge is performed. To check an independently committed candidate, run `npm run gate -- RUN_ID FULL_COMMIT_SHA`. It requires the exact tested bytes in `fixture/book.js` and a successful SonarQube Cloud check on that commit in this GitHub repository. Missing, neutral and stale results block approval. The submission also requires a passing gate on main.

## Pull the plug

Run this separately from the uninterrupted overnight session.

```sh
npm run shift -- --id unplug --pause-before verify
# After READY, kill the node process in another terminal, then restart
npm run shift -- --id unplug
```

The pause occurs after the engineer's durable checkpoint. Terminate the first process before relaunching. For an automated SIGKILL and restart run `node --test test/recovery.test.mjs`. Check `runs/unplug/events.jsonl` for the resume event and one start per completed operation. The Omega workflow journal records checkpoints and SQLite stores receipts for completed steps and individual browser journeys. Uncertain paid operations are held rather than sent again.

Keep local run folders private. They contain Tirion working files. Export only reviewed evidence for submission.
