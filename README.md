# Ghost User

[Run a browser test](https://ghost-user-nightshift.vercel.app/) · [Replay the overnight report](https://ghost-user-nightshift.vercel.app/morning.html) · [Try the checkout playground](https://ghost-user-nightshift.vercel.app/lab.html)

Ghost User tests what a website **actually saved** after someone clicked twice, lost their connection or used two tabs. It runs real browsers while you’re away. You can replay a live check or come back to a summary of scheduled visits.

## Try it on a separate site

Open a site yourself, then follow its **Test with Ghost User** link and click **Start Night Shift**. The runner opens the public URL in a fresh browser and checks the outcome. You can also select **Live sites** on the homepage.

| Open the site | Try this yourself | Run it in Ghost User |
| --- | --- | --- |
| [TodoMVC](https://todomvc-nightshift.vercel.app/) | Open two tabs before adding a task in each with Enter. Reload. | [Check for a lost task](https://ghost-user-nightshift.vercel.app/?site=todo) |
| [Luna Cinema](https://luna-cinema-nightshift.vercel.app/) | Double-click Book and count the simulated tickets. | [Check for duplicates](https://ghost-user-nightshift.vercel.app/?site=luna) |
| [Fern Park](https://fern-park-nightshift.vercel.app/) | Open Help or narrow the screen. | [Check the pages](https://ghost-user-nightshift.vercel.app/?site=fern) |
| [Field Notes](https://field-notes-nightshift.vercel.app/) | Open two tabs before saving a note in each. Reload. | [Test and repair a copy](https://ghost-user-nightshift.vercel.app/?site=notes) |

TodoMVC runs the [upstream Knockout application code](https://github.com/tastejs/todomvc/blob/ff43b02e59dfa604386bb382034b2cd07c2bcd8a/examples/knockoutjs/js/app.js) on our own deployment. We added a link back to the runner, served dependencies locally and omitted the optional learning sidebar. We built the other three sites to demonstrate specific failures. No payment goes through and the data stays in each browser.

## Night Shift evidence

[Morning report](https://ghost-user-nightshift.vercel.app/morning.html) · [Timestamped run log](runs/overnight.jsonl) · [Stop and restart](docs/running.md#reproduce-the-crash) · [Cinema repair PR](https://github.com/jivansh77/NightShift/pull/5) · [Quality gate](https://sonarcloud.io/dashboard?id=jivansh77_NightShift&branch=main)

On December 19, 2026, the unattended browser survey ran from 15:04 to 21:09 UTC. Run `npm run evidence` to check the 363 progress records and the 29,445 completed journeys. Seven optional suggestions were held during this run. The [recovery run](evidence/recovery.jsonl#L69-L73) is a separate experiment.

## Start with two tabs

Open [Ghost User](https://ghost-user-nightshift.vercel.app/) and click **Watch a repair**. Leave the URL blank. The button starts a fresh test of our sample notebook, Field Notes.

1. Two tabs open the same empty list. A saves a note. Then B saves another. Reopen the list and only B’s note is there.
2. Ghost User repeats the test. Refreshing A makes no difference. Refreshing B just before it saves protects both notes. B was writing an old copy of the list over A’s change.
3. On a separate copy, Ghost User changes one line so B reads the latest list before saving. The three tests run again on desktop and phone. Compare **Original · 1 of 2 saved** with **Repair · 2 of 2 saved**.

The red rows describe the original app. The six passing checks describe the edited copy. The website leaves your code alone. A [separate worker](docs/running.md#repair-a-separate-repository) ran these checks in the Field Notes repository and opened a draft pull request for review. It only handles this particular JavaScript list pattern.

## Keep the test that caught it

Under **Catch this bug next time**, click **Download Playwright test**. The Field Notes file includes the original notebook and a copy with the one-line fix. Put the download in a Node project with `@playwright/test` and Chromium installed. Run the same file twice.

```sh
npx playwright test ghost-list-1.spec.mjs
GHOST_FIXED=1 npx playwright test ghost-list-1.spec.mjs
```

The first command should fail because A’s note disappeared. The second should pass. The runner was able to drop the refresh step and reproduce the loss in four steps. [Export a test for your own app](docs/running.md#save-a-playwright-regression-test) to catch the same mistake on a future pull request.

## Try the other checks

| What you want to see | Where to go | What happens |
| --- | --- | --- |
| A fresh test with screenshots | [Start a shift](https://ghost-user-nightshift.vercel.app/) → **Sample app** → **Luna Cinema** → **Start Night Shift** | Compare one click, a double-click and a retry after reloading. Select a visitor to replay the steps. |
| The hosted agents working after you close the tab | **Sample app** → **Fern Park** → **When to run** → **Rehearsal** | Allow repeated checks and start the shift. Return to the homepage in the same browser profile after about a minute. Look for two rounds and the planner and reviewer labels. |
| A completed six-hour run | [Morning report](https://ghost-user-nightshift.vercel.app/morning.html) → **The last seat** → **After repair** | Replay the recorded cinema experiment. Compare two confirmed bookings for one seat with the corrected result. |

For scheduled visits, [Omega](web/server/agents.mjs) runs a planner and a reviewer. The planner chooses from the visitors you approved. Chromium runs the checks. The reviewer summarizes what happened. You can see whether each decision came from Gemini or fallback rules. **Overnight** schedules seven rounds an hour apart. Each visit produces a summary. Choose **Now** for screenshots.

To [test your own staging site](docs/running.md#run-a-hosted-check), verify a public HTTPS page you control. You can check links and layout, duplicate orders or lost list entries. Use a signed-out test site with disposable data. Orders and notes can be real writes.

## The overnight cinema experiment

Ivy and Ali both got an $18 ticket. The cinema had one seat left.

We built a small cinema for [Night Shift](https://www.wemakedevs.org/hackathons/nightshift) so we could compare the receipts in two browsers with the booking records.

![Two confirmations for one seat in the original checkout. After the fix, one buyer sees Sold out.](evidence/morning.png)

On December 19, the cinema failed **17 of 30** checks across desktop and phone. Those included overselling, duplicate bookings, dropped connections and a group discount that stuck around after someone removed a ticket.

The repair passed all 30 checks and 15 new ones. We left it running for another **6 hours and 5 minutes**. It completed 29,445 browser journeys with no further failures. That count includes repeated tests with different quantities, devices and timing.

One part broke. Our guest agent kept suggesting things like entering card details. The cinema has no card form, so the runner rejected all seven suggestions. We changed the agent to send short commands the browser understands, such as `buy reload twin retry`. In a separate run, seven new guests each reproduced a duplicate booking on the original checkout. All seven passed on the repair.

| Check it yourself | What to look for |
| --- | --- |
| [Overnight log](runs/overnight.jsonl) · `npm run evidence` | Check the timestamps, job counts and uninterrupted run time. |
| [Guest replays](evidence/guests.jsonl) · `npm run guests` | Watch the same seven sequences go from `duplicate` to `pass` in the terminal. |
| [Crash recovery log](evidence/recovery.jsonl#L72) · `node --test test/recovery.test.mjs` | We killed the process. It resumed at the next step without paying for the same model calls twice. |

### Who does what?

The [cinema workflow](src/workflow.mjs) runs on Omega. The scout collects receipts and orders. The analyst explains the mismatches. In a live run the engineer uses Tirion to propose a patch. If the browser retest fails, the reviewer gets one attempt to revise it. Ghost User tests the patch against new cases and records the result. A proposed [cinema repair](https://github.com/jivansh77/NightShift/pull/5) needs a passing SonarQube check on the tested commit. A human decides whether to merge.

The cinema has known buttons, booking rules and prices. The repair can change a small piece of JavaScript and three settings for inventory, retries and discounts. We keep the original checkout available so you can reproduce the bugs. No money changes hands.

## Try it locally

You’ll need Linux, Node 22.18 or newer and Chromium. Set `CHROMIUM_PATH` if Chromium lives somewhere other than `/usr/bin/chromium`.

```sh
npm ci
npm run shift -- --id first-show
npm run report -- first-show
```

Open [the report](http://127.0.0.1:3000). Under **Last seat**, switch from Ivy and Ali to Jo and Kai. Now there are two seats. A fix that simply blocks the second buyer would fail here.

Then try **Lost connection**. David and Cam both see the same error. Click the offline step for each of them. David already has a booking. Cam doesn’t. That one detail changes what the retry needs to do.

This command runs the browser tests with a [reference repair](fixture/reference.js) and needs no key. The report should show **17 / 30** original failures, **30 / 30** passed retests and **15 / 15** new paths passed. [Run a live shift with Tirion](docs/running.md#generate-a-repair) to generate a new repair.

### Stop a job and resume it

Run `node --test test/recovery.test.mjs` to kill a real local worker before verification and restart it with the same ID. The test checks that completed steps started only once. To do it yourself, follow the [manual shutdown and restart](docs/running.md#reproduce-the-crash). In the [recorded run](evidence/recovery.jsonl#L69-L73), the engineer had already finished, so the first step after restart was the browser trial.

## What happens outside our cinema?

We tried the same two-tab test on the [Knockout example from TodoMVC](https://github.com/tastejs/todomvc/tree/ff43b02e59dfa604386bb382034b2cd07c2bcd8a/examples/knockoutjs). Both tabs open an empty list. Tab A adds **Book venue**. We wait until the browser has saved it. Tab B adds **Send invites**. Close both tabs and reopen the list.

Only **Send invites** is there.

We ran it twice more, changing which tab refreshed just before B saved.

| What we did | Cinema bookings after reopening | TodoMVC tasks after reopening |
| --- | --- | --- |
| Neither tab refreshed | Both | Send invites |
| Refreshed A | Both | Send invites |
| Refreshed B | Both | Book venue, Send invites |

The second tab can overwrite a change it never saw. Refreshing it helps explain the loss. We left the upstream code untouched.

[See the six recorded traces](evidence/field.json) or run `npm run field` after installation. The [browser test](field/two-tabs.mjs) is shared. Each [adapter](field/adapters.mjs) tells it how to save an item and which records should survive. The cinema has a repair workflow. The TodoMVC experiment stops at diagnosis.

## What happens if you change the rules?

[Give the cinema two seats](https://ghost-user-nightshift.vercel.app/lab.html). Both buyers should get tickets. Switch to **Lost connection** and move the interruption from after the save to before it. The customer sees the same error either way.

The playground runs the [same reservation service](report/office.mjs) as the browser tests. The two videos below the controls show the actual browser sessions for the last seat. In a separate repeatability check, we ran 30 scenarios three times each. Several phone retries added an extra $36 every time. Those are simulated ticket totals.

[Try a localhost app](docs/running.md#check-your-own-staging-app) · [Runbook and quality checks](docs/running.md) · [SonarQube](https://sonarcloud.io/dashboard?id=jivansh77_NightShift) · [MIT license](LICENSE)

## AI tools we used

We used [Tirion](evidence/tirion.jsonl) to build the project and propose checkout repairs. We also used ChatGPT for brainstorming and submission planning, and Codex for implementation, integration, debugging, browser tests, documentation and deployment. Google Gemini powered our Tirion calls and the hosted planner and reviewer. The two-tab list repair uses a rule in [the repair worker](web/server/fix.mjs). The browser checks determine whether the change passes.
