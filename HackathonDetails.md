# NIGHTSHIFT

Build AI agents that work while you sleep

Built for platform engineers, SREs and developers, and open to everyone.

Build a small team of AI agents that takes care of a boring developer job overnight. Write it with Tirion, Sonar's coding agent, run it on Omega, Future AGI's agent framework, and wake up to code that's checked and holds up.

This hackathon is sponsored by Sonar and Future AGI.

Hacking starts

Thu, Dec 17, 12:01 AM IST
Submissions close

Wed, Dec 23, 11:59 PM IST

Team codeTN4J92

## Partners in Code

2 of 4 seats filled.

- Jivansh Chawla (you)

    @jivansh77

    Leader
- Tejashwini Gowda

    @tejashwinigowda


Invite by email

[Overview](https://www.wemakedevs.org/hackathons/nightshift)[Judges](https://www.wemakedevs.org/hackathons/nightshift/judges)[Schedule](https://www.wemakedevs.org/hackathons/nightshift/schedule)[Rules](https://www.wemakedevs.org/hackathons/nightshift/rules)[Resources](https://www.wemakedevs.org/hackathons/nightshift/resources)

01 / The challenge

## Your agents take the night shift

In one line: pick a boring developer chore, and build AI agents that do it overnight without you.

Every dev team has jobs nobody wants to do: sorting new GitHub issues, updating old packages, fixing flaky tests and keeping the docs up to date. AI agents can do these jobs now. The hard part is trusting what they did while nobody was watching.

In Night Shift, you build a small team of AI agents that does one of these jobs by itself, overnight. You build it so the work still holds up in the morning.

Morning reportExample · 07:00 AM

Good morning. Here is what happened while you were asleep:

- 12 new issues sorted and labelled
- 3 packages updated, all checks passed
- 1 flaky test fixed
- 03:12 AM: the process stopped. 03:13 AM: picked up again from step 4 of 6
- SonarQube quality gate: Passed
- Needs you: 1 pull request to approve

Two tools, two jobs

### Build it with Tirion.

Tirion is a free coding agent from Sonar. You use it to write your project. Code quality and security checks are built into how Tirion works, so the code it writes holds up. It also trims what the model has to read, which Sonar says cuts the cost of each attempt by 10 to 33%.

### Run it on Omega.

Omega is an open-source framework from Future AGI for teams of AI agents that run for hours or days. It saves your agents' progress as they work, so if something crashes at 3 AM, they carry on from where they stopped.

The short version: Build it with Tirion, run it on Omega.

How a night shift works

1. 01

    ### Pick a chore.

    Choose a real developer job that keeps coming back, like sorting issues or updating packages.

2. 02

    ### Build your crew with Tirion.

    Use Tirion to write a small team of agents on Omega. SonarQube checks your code each time you push it to GitHub.

3. 03

    ### Clock out.

    Start your agents and leave them alone. They need to run by themselves for at least 6 hours and keep a log of what they did.

4. 04

    ### Pull the plug.

    In your demo, stop the program in the middle of a job and start it again. Your agents should carry on from where they stopped, not start over.


What you need to submit

1. A public GitHub repo with your project, started during the hackathon. Your README should explain what your agents do and how to run them.
2. Your SonarQube Cloud project link, with the quality gate passing on your main branch.
3. A run log showing your agents worked on their own for at least 6 hours during the hackathon.
4. A demo video of 3 minutes or less. It should show Tirion building your project, your agents at work, and the pull-the-plug test.
5. A short feedback form on Tirion and Omega: what worked, what broke and what's missing. It takes a few minutes and goes straight to the Sonar and Future AGI teams.

Set it up with one prompt

Open Tirion in an empty folder and paste this to get a starter project:

Create a new Node.js project for an Omega agent team. Install @future-agi/omega-core, @future-agi/omega-sdk and @future-agi/omega-memory from npm (never install anything from the @omega scope). Use github.com/future-agi/omega as the reference, especially examples/cookbook/39-crash-safe-workflow and examples/cookbook/41-nightly-scheduled-agent. Build two agents that work together on \[describe your chore\]. Save their progress to disk so a restarted process picks up from its last saved step, and write a timestamped log of every step to a runs/ folder. Add a README with setup steps and a .env.example file. Plan first, then build, and keep the SonarQube checks passing.

02 / Prizes

## Three prizes, one challenge

There's one challenge, three cash prizes and two bonus prizes, plus a HomeView draw for everyone who stars Omega on GitHub. The cash prizes go to the best use of both tools, the best use of Tirion and the best use of Omega, and the best morning report and the best social media post win the bonuses.

- ### Best use of Tirion

    $1,000

    In cash

- ### Best use of both tools

    $1,500

    In cash

- ### Best use of Omega

    $1,000

    In cash


![A pair of AirPods in their case](https://www.wemakedevs.org/_next/image?url=%2F_next%2Fstatic%2Fimmutable%2Fmedia%2Fairpods.2_hb0t13nz6s_.png&w=3840&q=90)

Bonus

### Best Morning Report

AirPods 5 for every team member

Every night shift ends with a handover. Have your agents leave you a morning report of what they did, what they fixed and what needs your attention, and show it in your demo. The funniest, smartest or most useful one wins.

Ideas for your report

- +A Slack or Discord message waiting for you when you wake up
- +A short email digest with links to every change
- +A one-page dashboard of the night's work
- +A short voice note read out by your agents
- +A comic-strip recap of the night

Tip: Keep it short and honest. A report that admits what went wrong beats one that only shows the wins.

![An Apple HomeView](https://www.wemakedevs.org/_next/image?url=%2F_next%2Fstatic%2Fimmutable%2Fmedia%2Fhomeview.04hs35pz111xm.webp&w=3840&q=90)

Bonus draw

### Star Omega, win a HomeView

Star Omega on GitHub before submissions close and you're in the draw. One random registered participant who starred the repo wins an Apple HomeView.

![A dark grey Keychron mechanical keyboard with an orange escape key](https://www.wemakedevs.org/_next/image?url=%2F_next%2Fstatic%2Fimmutable%2Fmedia%2Fkeychron.3z-n_ms1yp9ym.webp&w=3840&q=90)

Bonus

### Best social media post

A Keychron mechanical keyboard

Share what you built on both X and LinkedIn, say it's for the Night Shift hackathon, and tag Sonar, Future AGI and WeMakeDevs in both posts. The best post wins a Keychron mechanical keyboard.

To enter, add your X and LinkedIn post links when you submit your project. The posts have to go up before submissions close.

X

[@SonarSource](https://x.com/SonarSource)[@FutureAGI\_](https://x.com/FutureAGI_)[@WeMakeDevs](https://x.com/WeMakeDevs)
LinkedIn

[Sonar](https://www.linkedin.com/company/sonarsource/)[Future AGI](https://www.linkedin.com/company/futureagi/)[WeMakeDevs](https://www.linkedin.com/company/wemakedevs)

How to win

To win any prize, your project has to use both tools. Build it with Tirion and run your agents on Omega. A project that only uses one of them can't win.

Step 01

### Qualify

Your project needs all of these to be judged:

- It's built with Tirion, your repo is connected to SonarQube, and the quality gate passes on your main branch.
- Your agents run on Omega and work on their own for at least 6 hours, with a log to show it.
- It passes the pull-the-plug test: stop it in the middle of a job, start it again, and it carries on from where it stopped.
- Your demo video is 3 minutes or less and shows all of the above.

Step 02

### Get scored

Finalists are scored out of 100 by Sonar, Future AGI and WeMakeDevs. The highest total wins Best use of both tools. Sonar picks Best use of Tirion from the Tirion scores, and Future AGI picks Best use of Omega from the Omega scores. The full scorecard is in the Judging section. [See the scorecard](https://www.wemakedevs.org/hackathons/nightshift#judging).

What winning projects do. Using both tools gets you in. The projects that win are the ones where the two tools work together:

1. GoodYou built it with Tirion and it runs on Omega.
2. BetterYour Omega agents also read SonarQube results, like failed checks or open issues, and act on them.
3. BestYour Omega agents hand every code change to Tirion, and nothing gets merged until SonarQube passes it. Tirion makes sure the code is right, and Omega makes sure the work keeps going.

Tip: Tirion can run without a chat window using tirion --prompt, so your agents can call it like any other command. Recipe 52 in Omega's cookbook shows how to run a coding agent as a worker.

Ideas to start from

Every idea is built with Tirion and runs on Omega.

- ### Tech debt night crew

    Omega agents read your SonarQube issues each night, pick the safe ones and hand them to Tirion to fix, keeping the quality gate green.

- ### Dependency night watch

    An Omega agent spots outdated or vulnerable packages, Tirion updates them, and a pull request only opens when the checks pass.

- ### Flaky test hunter

    Omega agents rerun your tests overnight and find the ones that fail at random, then Tirion fixes them.

- ### Issue triage desk

    An Omega team labels new GitHub issues, spots duplicates and tries to reproduce bugs, and Tirion drafts fixes for the simple ones.

- ### Overnight incident watcher

    Omega agents watch your logs and write a short note on what went wrong, and Tirion drafts a fix, checked by SonarQube, for you to approve in the morning.

- ### Docs drift fixer

    After each merge, an Omega agent compares the code with the docs, and Tirion writes the updates wherever they no longer match.

- ### Pull request babysitter

    Omega agents watch open pull requests, and when a check fails, Tirion fixes the problem and pushes again.

- ### Alert triage desk

    Omega agents watch your overnight alerts and group the noisy ones, and Tirion drafts a fix or a runbook update that SonarQube checks.

- ### Config drift checker

    Omega agents compare your Kubernetes or Terraform config with what's actually running, and Tirion opens a pull request to fix the drift, checked by SonarQube.


Prizes are shared within the team. Each team can win one of the three cash prizes, and any qualifying team can also win either bonus. If we can't ship a prize to your country, you get the cash value instead.

03 / Get started

## How to get started

Every link you need is on the [Resources tab](https://www.wemakedevs.org/hackathons/nightshift/resources).

1. 01

    ### Install Tirion.

    The easiest way is to download the desktop app from the Tirion site. If you prefer the terminal, run the command below on macOS or Linux, or use the PowerShell command on the Tirion site for Windows. Open Tirion and pick a model: use an API key, sign in with ChatGPT or GitHub Copilot, or run a free local model with Ollama.

    `curl -fsSL https://raw.githubusercontent.com/tirioncode/tirion/main/install.sh | sh`

    [Download Tirion](https://fandf.co/4fYVui1)

2. 02

    ### Install Omega.

    You need Node.js 22.18 or later. Install the CLI, connect a model with omega setup, then create a starter project with omega init. To use Omega as a library in your code, install the three packages in the last command.

    `npm i -g @future-agi/omega`
    `omega setup`
    `omega init my-night-shift`
    `npm install @future-agi/omega-core @future-agi/omega-sdk @future-agi/omega-memory`

    [Omega quickstart](https://github.com/future-agi/omega/blob/main/docs/public-docs/get-started/quickstart.md)[Omega docs](https://github.com/future-agi/omega/blob/main/docs/public-docs/index.md)

3. 03

    ### Put your project on GitHub and connect SonarQube.

    Create a public repo. Then sign up for SonarQube Cloud with your GitHub account (it's free for public projects) and import the repo.

    [Sign up for SonarQube Cloud](https://www.sonarsource.com/products/sonarqube/cloud/signup-free/)

4. 04

    ### Build your crew.

    Open Tirion in your project folder and describe the chore. Plan it with Tirion first, then build it. Commit as you go.

5. 05

    ### Start your night shift.

    Run your agents and leave them alone for at least 6 hours. Save the log in a runs/ folder in your repo.

6. 06

    ### Try the pull-the-plug test.

    Stop the program in the middle of a job, for example by closing the terminal window, then start it again. Your agents should pick up from their last saved step. Record this for your demo.

7. 07

    ### Submit.

    Add your repo, SonarQube project link, demo video and feedback form on the WeMakeDevs project page, plus your X and LinkedIn post links if you're going for the social media prize, before Wednesday, December 23, 11:59 PM IST.


04 / Judging

## The scorecard

Finalists are scored out of 100 by Sonar, Future AGI and WeMakeDevs.

How judging works

1. Stage 01

    ### Every submission

    Checked by WeMakeDevs for the basics: a public repo, a passing SonarQube quality gate, agents running on Omega, a 6-hour run log, the pull-the-plug test, a working demo video and the feedback form.

2. Stage 02

    ### Shortlist

    Put together by WeMakeDevs.

3. Stage 03

    ### Finalists

    Scored out of 100 by Sonar, Future AGI and WeMakeDevs, using the criteria below. The highest total wins Best use of both tools, Sonar picks Best use of Tirion and Future AGI picks Best use of Omega. For the top finalists, the judges run the pull-the-plug test themselves.


How projects are scored · 100 points

1. 25points

    ### How well you used Tirion and SonarQube

    Judged by Sonar

    Tirion is central to how the project was built, SonarQube issues are found and fixed where you can see it, and the quality gate passes on real code, not on a nearly empty repo.

2. 25points

    ### How well you used Omega

    Judged by Future AGI

    Agents with clear roles that hand work to each other, progress saved properly with no finished work repeated after a restart, and a long unattended run with a readable log.

3. 20points

    ### How well the two tools work together

    Judged by Sonar and Future AGI

    Good, Better or Best, as described in Prizes. The more your agents rely on Tirion and SonarQube to check their work, the more points you get.

4. 20points

    ### Would a real team leave this running?

    Judged by WeMakeDevs

    The chore is a real one, and the work your agents do can be trusted.

5. 10points

    ### Demo video

    Judged by WeMakeDevs

    Clear in 3 minutes or less, showing both tools and the pull-the-plug test.


Tie-break: If two projects have the same total, the one with the higher "work together" score wins.

Best Morning Report bonus: Judged separately by WeMakeDevs. We look for a report that's clear, useful, honest about what went wrong and fun to read. WeMakeDevs also picks the Best social media post.

05 / Sponsors

## Meet the sponsors

This hackathon is sponsored by Sonar and Future AGI.

Tirionby![Sonar](https://www.wemakedevs.org/_next/static/immutable/media/sonar-logo.2tfwlko8ig3iz.svg)

Tirion is a free coding agent from Sonar for your desktop and terminal, on macOS, Linux and Windows. Bring your own models from 31 providers, or run local ones, and mix them in one session. Code quality and security checks are built into the agent loop, and it can verify its work with SonarQube, so AI-written code holds up. Your agent, your models, your rules.

- Works with 31 model providers
- Local models with Ollama or LM Studio
- SonarQube checks built in
- Desktop and terminal apps
- 10 to 33% lower cost per attempt (Sonar's figures)
- Free while in beta

Omegaby![Future AGI](https://www.wemakedevs.org/_next/static/immutable/media/futureagi-logo.3nuau1ok92xwy.svg)

Omega is an open-source framework for teams of AI agents that keep running for hours or days. Agents can hand work to each other, remember what they have done, run on a schedule and pick up after a crash without repeating finished steps. It's Apache-2.0 licensed and works with TypeScript and Python.

- Open source (Apache-2.0)
- Agent teams
- Survives crashes
- Runs on a schedule
- TypeScript and Python

06 / FAQ

## Got questions?

When is the hackathon?Who can take part?Can I build on my own?Do I need to know Tirion or Omega already?Do I have to use both Tirion and Omega?How are the winners picked?Is it free?What does "run on their own for 6 hours" mean?
What is the pull-the-plug test?Can I use other AI coding tools?Can I use code from my job?Does my project have to work on a real codebase?What are the prizes?Where do I register?Where can I get help?

![WeMakeDevs Logo](https://www.wemakedevs.org/_next/static/immutable/media/logo.2qiklzeh_kmwi.svg)

Helping great developer tools reach the builders who will shape the future.

Keep in touch

### Developers

[Hackathons](https://www.wemakedevs.org/hackathons)[Meetups](https://www.wemakedevs.org/meetups)[Scholarships](https://www.wemakedevs.org/scholarships)[Event Calendar](https://calendar.google.com/calendar/u/3?cid=Y19lMjYzNjA1NTgyNDA5NjJhODRlMWI2ZGRkNTViZWMyNjI4YjQ1YzVlZjYxMmUzZGM0ODY4NWJhNTcxMTEyZjJjQGdyb3VwLmNhbGVuZGFyLmdvb2dsZS5jb20)[Feedback](https://www.wemakedevs.org/settings/feedback)

### Businesses

[Partners](https://www.wemakedevs.org/#partner-with-us)[Contact Us](mailto:contact@wemakedevs.org)

### Company

[Blog](https://www.wemakedevs.org/blogs)[Reports](https://www.wemakedevs.org/reports)[Case Studies](https://www.wemakedevs.org/case-studies)[Careers](https://www.wemakedevs.org/careers)[Code of Conduct](https://www.wemakedevs.org/coc)[Privacy Policy](https://www.wemakedevs.org/privacy)[Terms of Service](https://www.wemakedevs.org/terms

Schedule

## How the event runs

The start and the deadline are shown in your own time zone.

1. Open now

    Registration

    Register on this page, solo or in a team of up to 4. You can plan before the start, but your code is written during the hackathon.

2. Dec 17, 12:01 AM GMT+5:30

    Hacking starts

    Create your repo and your SonarQube project, and start building your crew with Tirion.

3. Dec 23, 11:59 PM GMT+5:30· Next

    Submissions close

    Your repo, SonarQube project link, 6-hour run log, demo video and feedback form have to be in by now. Your social media posts have to be up, and Omega starred on GitHub, to be in for the keyboard and the HomeView draw.

4. Early January 2027

    Winners announced

    Sonar, Future AGI and WeMakeDevs score the finalists and pick the best use of both tools, of Tirion and of Omega. The best morning report, the best social media post and the HomeView draw winner are announced too.


   Rules

## The rules

The short version. The [Code of Conduct](https://www.wemakedevs.org/coc) applies throughout.

1. 01

    Open to everyone. Solo or teams of up to 4, and each person can be on one team.

2. 02

    Hacking runs from December 17, 12:01 AM IST to December 23, 11:59 PM IST. You can plan beforehand, but your code, agents and SonarQube project must be created during the hackathon.

3. 03

    Your project must be built with Tirion and your agents must run on Omega.

4. 04

    Your repo must be public, with an open-source license, a README and no secrets committed.

5. 05

    Your main branch must pass the event's SonarQube quality gate, and you can't change or weaken that gate.

6. 06

    Your agents must run unattended for at least 6 hours during the hackathon, with a log to show it.

7. 07

    Your demo video must be 3 minutes or less and show Tirion, the agents running and the pull-the-plug test. Fill in the feedback form when you submit.

8. 08

    Don't use your employer's code, data or secrets.

9. 09

    Faked logs, staged demos or recycled projects mean disqualification.

Resources

## Everything you need to get started

### Tirionby![Sonar](https://www.wemakedevs.org/_next/static/immutable/media/sonar-logo.2tfwlko8ig3iz.svg)

- [Tirion website](https://fandf.co/4fYVui1)
- [Docs and install](https://www.tirioncode.com/docs/)
- [Your first task with Tirion](https://www.tirioncode.com/docs/quickstart/)
- [Connect a model provider](https://www.tirioncode.com/docs/providers/)
- [Use local models](https://www.tirioncode.com/docs/local-models/)
- [Run Tirion from scripts (headless mode)](https://www.tirioncode.com/docs/automation/)
- [MCP servers](https://www.tirioncode.com/docs/mcp/)
- [Tirion on GitHub](https://github.com/tirioncode/tirion)

### ![Sonar](https://www.wemakedevs.org/_next/static/immutable/media/sonar-logo.2tfwlko8ig3iz.svg)SonarQube Cloud

- [Sign up for SonarQube Cloud (free for public projects)](https://www.sonarsource.com/products/sonarqube/cloud/signup-free/)
- [Getting started with GitHub](https://docs.sonarsource.com/sonarqube-cloud/getting-started/github/)
- [SonarQube MCP Server](https://docs.sonarsource.com/sonarqube-mcp-server/)

### Omegaby![Future AGI](https://www.wemakedevs.org/_next/static/immutable/media/futureagi-logo.3nuau1ok92xwy.svg)

- [Omega on GitHub](https://github.com/future-agi/omega)
- [Quickstart](https://github.com/future-agi/omega/blob/main/docs/public-docs/get-started/quickstart.md)
- [Docs home](https://github.com/future-agi/omega/blob/main/docs/public-docs/index.md)
- [Cookbook (60 ready-to-run recipes)](https://github.com/future-agi/omega/blob/main/examples/cookbook/README.md)
- [Recipe 39, save progress and recover from a crash](https://github.com/future-agi/omega/tree/main/examples/cookbook/39-crash-safe-workflow)
- [Recipe 41, run an agent every night](https://github.com/future-agi/omega/tree/main/examples/cookbook/41-nightly-scheduled-agent)
- [Recipe 45, triage desk with handoffs](https://github.com/future-agi/omega/tree/main/examples/cookbook/45-triage-handoff-desk)
- [Recipe 46, planner, solver and verifier team](https://github.com/future-agi/omega/tree/main/examples/cookbook/46-planner-solver-verifier-team)
- [Recipe 52, run a coding agent's command line as a worker](https://github.com/future-agi/omega/tree/main/examples/cookbook/52-supervise-cli-subagents)
- [How to supervise command-line coding agents](https://github.com/future-agi/omega/blob/main/docs/public-docs/how-to/multi-agent/supervise-cli-coding-agents.md)
- [How to schedule a nightly agent](https://github.com/future-agi/omega/blob/main/docs/public-docs/how-to/workflows/schedule-a-nightly-agent.md)
- [How to resume after a crash](https://github.com/future-agi/omega/blob/main/docs/public-docs/how-to/workflows/resume-after-a-crash.md)
- [Omega CLI on npm](https://www.npmjs.com/package/@future-agi/omega)
- [Python client on PyPI](https://pypi.org/project/omega-client/)

- [Register](https://www.wemakedevs.org/hackathons/nightshift)
- [Rules](https://www.wemakedevs.org/hackathons/nightshift/rules)

### Getting help

Ask us anything about the hackathon in the WeMakeDevs Discord. For Tirion questions, we recommend posting in Tirion's GitHub Discussions. For questions about SonarQube and other Sonar products, try the Sonar Community.

- [WeMakeDevs Discord, with Tirion and Omega help channels](https://discord.gg/wemakedevs)
- [Tirion questions (GitHub Discussions)](https://github.com/tirioncode/tirion/discussions)
- [Sonar product questions (Sonar Community)](https://community.sonarsource.com/)
- [Omega bugs and questions (GitHub Issues)](https://github.com/future-agi/omega/issues)
  