# Ghost User

[Try the checkout](https://ghost-user-nightshift.vercel.app/lab.html) · [Start a shift](https://ghost-user-nightshift.vercel.app/) · [Replay the morning report](https://ghost-user-nightshift.vercel.app/morning.html) · [See the lost task in TodoMVC](https://ghost-user-nightshift.vercel.app/morning.html#todos)

Ivy and Ali both got an $18 ticket. The cinema had one seat left.

Open either browser and the checkout looks fine. Put the two receipts next to the cinema’s booking records and you can see the same seat sold twice.

We built Ghost User for [Night Shift](https://www.wemakedevs.org/hackathons/nightshift) to catch bugs like this while we sleep. It plays both customers in Chromium, checks what the cinema actually saved, then asks Tirion to fix the checkout and tries to break it again.

![Two confirmations for one seat in the original checkout. After the fix, one buyer sees Sold out.](evidence/morning.png)

## Watch a repair

Open [Ghost User](https://ghost-user-nightshift.vercel.app/) and choose **Watch a repair**. Two tabs start with an empty notebook. Each saves one note. When the browser reopens the list, only the second note survives.

Ghost User tries the same sequence twice more. Refreshing the first tab changes nothing. Refreshing the second saves both notes. That narrows the problem down to what the second tab knew when it saved.

The runner refreshes the cached array just before appending, then replays all three sequences on desktop and phone. You can compare the two screenshots and inspect the line that changed. The [repository worker](scripts/repair-repo.mjs) ran the same checks in a separate Field Notes repository and opened a draft PR. It left the original version available for anyone to reproduce the bug.

## Run your own test online

Open [Ghost User](https://ghost-user-nightshift.vercel.app/) and click **Try a live example**. A fresh Chromium browser will book an $18 ticket. Compare the patient buyer’s one order with the two orders after a double-click. Select a visitor to replay the screenshots.

For your own app, paste the full HTTPS URL of a disposable checkout or list. Download the verification file and publish it at `/ghost-user.txt` on that domain. Choose visitors and a screen size, check the consent box and start the shift. Use **App controls** to point to your buttons and saved records. [Setup and limits](docs/running.md#run-a-hosted-check)

To try a site without a checkout or list, choose **Explore pages and layout**. The Fern Park sample has a broken Help link and a page wider than a small phone. Select **Rehearsal** for two scheduled rounds or **Overnight** for seven rounds spaced an hour apart. You can close the tab and return in the same browser profile.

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

For localhost, [run a probe](docs/running.md#check-your-own-staging-app) for lost list entries or duplicate orders. Repairs cover the cinema and a specific stale-list pattern in static JavaScript apps. See [repository setup](docs/running.md#repair-a-separate-repository).

## Try it locally

You’ll need Linux, Node 22.18 or newer and Chromium. Set `CHROMIUM_PATH` if Chromium lives somewhere other than `/usr/bin/chromium`.

```sh
npm ci
npm run shift -- --id first-show
npm run report -- first-show
```

Open [the report](http://127.0.0.1:3000). Under **Last seat**, switch from Ivy and Ali to Jo and Kai. Now there are two seats. A fix that simply blocks the second buyer would fail here.

Then try **Lost connection**. David and Cam both see the same error. Click the offline step for each of them. David already has a booking. Cam doesn’t. That one detail changes what the retry needs to do.

The demo uses a [reference repair](fixture/reference.js) so you can run it without a key. The browser tests run either way. [Run a live shift with Tirion](docs/running.md) to generate a new repair.

## What happened overnight

On December 19, the cinema failed **17 of 30** checks across desktop and phone. Those included overselling, duplicate bookings, dropped connections and a group discount that stuck around after someone removed a ticket.

The repair passed all 30 checks and 15 new ones. We left it running for another **6 hours and 5 minutes**. It completed 29,445 browser journeys with no further failures. That count includes repeated tests with different quantities, devices and timing.

One part broke. Our guest agent kept suggesting things like entering card details. The cinema has no card form, so the runner rejected all seven suggestions. We changed the agent to send short commands the browser understands, such as `buy reload twin retry`. In a separate run, seven new guests each reproduced a duplicate booking on the original checkout. All seven passed on the repair.

| Check it yourself | What to look for |
| --- | --- |
| [Overnight log](evidence/overnight.jsonl) · `npm run evidence` | Check the timestamps, job counts and uninterrupted run time. |
| [Guest replays](evidence/guests.jsonl) · `npm run guests` | Watch the same seven sequences go from `duplicate` to `pass` in the terminal. |
| [Crash recovery log](evidence/recovery.jsonl#L72) · `node --test test/recovery.test.mjs` | We killed the process. It resumed at the next step without paying for the same model calls twice. |

## How the repair works

[Omega](src/workflow.mjs) coordinates the work. A scout collects receipts and orders. An analyst explains the mismatches to an engineer, who asks Tirion for a patch. If the patch fails, a reviewer gets the failing examples and one more attempt. In our crash rehearsal, the first patch still failed eight checks.

We built the cinema specifically for this experiment. The runner knows its buttons, booking rules and expected prices. It accepts a small JavaScript change and three settings for inventory, retries and discounts. The original checkout stays broken so you can reproduce the bugs. No money changes hands.

[Runbook and quality checks](docs/running.md) · [SonarQube](https://sonarcloud.io/dashboard?id=jivansh77_NightShift) · [MIT license](LICENSE)

We used [Tirion](evidence/tirion.jsonl) to write the project. Codex helped with research, integration, the report UI, debugging and tests.
