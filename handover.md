# MistClone Handover

## Workspace and GitHub

| Item | Where to find it |
| --- | --- |
| Codex project | **MistClone**, a local Windows project |
| Working folder | `D:\MistClone` (PowerShell) |
| Public GitHub repo | [satish191821/MistClone](https://github.com/satish191821/MistClone) |
| Git remote | `origin` → `https://github.com/satish191821/MistClone.git` |
| Default branch | `main` |
| Current branch | `stage/07-ship` |

Start new Codex chats from the existing **MistClone** project and use the local folder for the latest work. Check the current branch and local changes before starting; this handover intentionally records no commit hashes.

## What we're building

MistClone helps maintainers catch README setup failures before new contributors encounter them. A user pastes a public GitHub URL. MistClone pins the commit, runs the README setup in a clean sandbox, streams output, and stops at the first failure. It proposes a README diff and shares a report with the baseline and verification runs.

**V1 scope:** Public Node.js repositories with an npm lockfile and one linear Linux setup flow documented in fenced shell blocks.

**Verification rule:** Apply the exact README diff to a temporary copy of the same pinned commit. Start a second clean sandbox with the same runtime profile and no state carried over. Show **Verified fix** only when the full amended setup passes from step one. Required steps that fail, are skipped, or do not complete leave the fix unverified.

**Selected stack:** Next.js and TypeScript on Vercel, Vercel Sandbox for sandbox runs, Supabase for run and report data, and the OpenAI API. The planned application models are `gpt-6-luna` for classifying README steps and `gpt-6.2-sol` for explaining failures and fixes. Verify both model IDs and access with the deployment account before live integration.

## Current stage and next task

Stages 5, 6, and 7 are merged and tagged `v0.5-review`, `v0.6-document`, and `v0.7-ship`. Stage 7 production is live from `a2e499e`; the server-ready demo passed and missing-build demo is verified. The stage evidence and report links are in [Stage 07](docs/stages/07.md). Stage 8 PR [#8](https://github.com/satish191821/MistClone/pull/8) is open on `stage/08-automate` with green push, PR, and manual live-page checks; its review comment, merge, tag, and release evidence are in [Stage 08](docs/stages/08.md).

The latest Stage 6 task adds a full-screen submission loader and the yellow three-line browser tab icon. See [stage notes](docs/stages/06.md#submission-overlay-and-browser-tab-icon) and [ledger](docs/evidence/ledger.md#submission-overlay-and-browser-tab-icon). No deployment was requested.

The current Stage 6 task updates the stamp animation, check outcome card, and verified result headline at phone widths. See [stage notes](docs/stages/06.md#stamp-and-check-outcome-motion) and [ledger](docs/evidence/ledger.md#stamp-and-check-outcome-motion). No deployment was requested.

Out-of-memory classification now requires heap evidence for exit 134 and excludes 143. Report secondary button hover uses ink on mist. Theme, file, and footer icons are more visible. See [stage notes](docs/stages/06.md#exit-134-evidence-hover-contrast-and-icons) and [ledger](docs/evidence/ledger.md#exit-134-evidence-hover-contrast-and-icons).

The previous Stage 6.4 visual work restored the tagged home, check, and result colors, the Copy line button, and the first failure details while keeping the new logo loader, dark live log, and result layout. `npm test` passed all 331 tests. This task rewrote the public README and retained the existing `npm` and `run` preview colors. See [Stage 6.4 notes](docs/stages/06.md#stage-64-readme-rewrite) and [task ledger](docs/evidence/ledger.md#stage-64-readme-rewrite). The branch is `stage/06-document`; no deployment was made.

Stage 5 reviewed the untrusted repository, sandbox, database, and public report boundaries and fixed readiness evidence, README redaction, and root npm install validation. [Stage 5 findings and checks](docs/stages/05.md#stage-5-security-review).

Stage 4.6 merged and was tagged `v0.4-test`. The participant confirmed that the production pre-check refused Meow-Generator without using a run check. The separate clean Vercel Sandbox run of MistClone's own README remains pending. [Stage 4.6 notes](docs/stages/04.md#stage-46-pre-check-size-and-pr-4-review-fixes).

Stage 4.3 selects fenced README commands with Luna during pre-check when the deterministic reader is inconclusive. Run admission saves the picks, omissions and usage. The check and report state which commands the result covers. The same 25 pinned projects went from zero admissions to 15 after replaying the recorded model answers through the corrected validator, with 72,226 live API tokens costing about $0.009685. The migration was applied in Stage 4.5; MistClone’s own clean Vercel Sandbox run remains pending. [Stage 4.3 evidence](docs/stages/04.md#stage-43-ai-selection-in-repository-pre-check).

Stage 4.2 adds the root README, tests its key-free pre-check plan, and adds hourly pre-check row retention to the existing minute-by-minute sweep. The tester checked 25 public repositories twice at the same pins. All 25 remained unsupported, and heading recognition exposed three more specific blockers. The migration awaits application. MistClone’s own clean Vercel Sandbox run remains a separate Stage 4 check. [Stage 4.2 evidence](docs/stages/04.md#stage-42-readme-and-pre-check-survey).

Stage 4.1 adds a GitHub-only pre-check ahead of run admission, a first-visit guide with three fill-in repos, and saved proof excerpts in **Run it yourself**. The approved Supabase migration is in the branch and awaits application. The built-in browser checked submissions with local fixtures and reports with saved evidence. [Stage 4.1 evidence](docs/stages/04.md#stage-41-repository-pre-check-and-visitor-guide).

Stage 4 adds copyable setup instructions from passing runs, pinned lockfile counts on real reports, and status titles on the check tab. The built-in browser verified the saved fixed, server-ready, and failed cases. The separate clean Vercel Sandbox check awaits a root README. [Stage 4 evidence](docs/stages/04.md#stage-4-report-reproduction-and-install-evidence).

Stage 3.23 merged PR 3 at `bea4fdb`, tagged `v0.3-build`, and deployed clean `main` with `npx vercel deploy --prod` from the linked local checkout. The Vercel Git-source deployment failed to read the GitHub repo and returned `git_info_fail`. The fresh server-ready check passed with HTTP 200 and the fresh missing-build check earned **Verified fix**. Continue on `stage/04-test` with the separate clean-environment run of MistClone's own README. [Release and live evidence](docs/stages/04.md#stage-323-build-release-and-production-checks), [production](https://mistclone.vercel.app).

Stage 2 **Design** was merged and tagged `v0.2-design`. Stage 3.1 added sample submission, playback, and reports on `stage/03-build`. Stage 3.2 adds the participant-approved marked README, responsive run comparison, and site navigation. Run `npm ci` and `npm run dev` to start the local prototype. [Stage 3 notes](docs/stages/03.md#stage-32-website-design).

Stage 3.3 linked the `mistclone` Vercel Hobby project, created the `mistclone` Supabase Free project in Mumbai, and published the sample site. `SUPABASE_URL` and `SUPABASE_SECRET_KEY` are in the ignored local environment file and in Vercel production as sensitive server variables. The public sample site uses fixtures. [Public sample site](https://mistclone.vercel.app), [Stage 3.3 notes](docs/stages/03.md#stage-33-vercel-and-supabase).

Stage 3.4 selected Vercel Sandbox and lowered the site-wide limit to 15 checks per rolling day. Real Run 1, the redaction and evidence fixes, and the production rendering fix are live. Both demo reports show the expected outcomes. [Stage 3.4 notes](docs/stages/03.md#stage-34-real-run-1), [production checks](docs/stages/03.md#stage-34-production-rendering-fix), [passing demo](https://mistclone.vercel.app/reports/ad36ddd3-4f5f-484f-b870-6483f65b644a), [broken demo](https://mistclone.vercel.app/reports/f891c48a-0217-4ba2-b8e7-db0ca9ab96a8).

Stage 3.5 implements OpenAI diagnosis, an exact README replacement or prerequisite insertion, fresh replay with the baseline image digest and settings, and a shareable report with model usage. Both local model probes passed. The updated broken demo and Supabase migration are published. Commit `b9fae27` is pushed and live with a sensitive production key. Both production demos completed after the quota reset. The broken demo earned Verified fix and completed checklist items 3–5. It used one Sol call costing $0.002144. The passing demo used no model. [Broken demo report](https://mistclone.vercel.app/reports/0456c325-e17f-4fa5-b89f-b5f13827afcf), [Passing demo report](https://mistclone.vercel.app/reports/8b53d631-4bb6-4e91-81bb-1b76b7966b2d). [Stage 3.5 notes](docs/stages/03.md#stage-35-readme-fix-and-second-run).

Stage 3.6 updates the home page, persistent theme, and live and saved evidence timelines on `stage/03-build`. Stage 3.7 refines the home copy, entry form and color palette; its local preview is at [127.0.0.1:3110](http://127.0.0.1:3110). No push or deployment was done for Stage 3.7. [Stage 3.6 notes](docs/stages/03.md#stage-36-design-update), [follow-up](docs/stages/03.md#stage-36-plain-language-follow-up), [Stage 3.7 notes](docs/stages/03.md#stage-37-clearer-home-page-intro).

Stage 3.8 shortens the home page below the hero and matches the participant-supplied external layout reference using MistClone components. The reference file is outside the repository. The two real reports lead the examples list, fixtures are marked as samples, support wording is aligned across the home and support page, and the new README badge and `npx mistclone` are marked “Not available yet.” The home menu links to its sections, and the old pages remain available. The preview is [127.0.0.1:3110](http://127.0.0.1:3110). No push or deployment was done for Stage 3.8. [Stage 3.8 notes](docs/stages/03.md#stage-38-shorter-home-page).

The Stage 3.8 color follow-up restored only the global color tokens from commit `ff4831e`, keeping the shorter layout. The local preview and live site match in light and dark mode. Tests, lint and typecheck passed; no push or deployment was done. [Palette restoration notes](docs/stages/03.md#stage-38-live-palette-restoration).

Stage 3.9 follows the participant’s reference for the split README and live log and the result’s fix, proof and totals. The local preview uses saved evidence. [Check preview](http://127.0.0.1:3110/runs/verified-setup), [result preview](http://127.0.0.1:3110/reports/verified-setup), [Stage 3.9 notes](docs/stages/03.md#stage-39-check-and-result-screens).

The Stage 3.9 follow-up restores the shared home header on the check and result, polishes the terminal, and keeps verified reports focused on the cause and successful replay. [Follow-up notes](docs/stages/03.md#stage-39-screen-polish).

Stage 3.10 removes leading blank lines from displayed logs. The home form links to a quota-free replay of the real broken demo, with its public report saved in the repository. The participant confirmed that palette commit `b295af1` used `gpt-6-luna` xhigh. [Stage 3.10 notes](docs/stages/03.md#stage-310-saved-replay-and-log-hydration).

Stage 3.11 adds six named check stages with log jumps and summaries from saved evidence. The bundled broken demo is labeled “Replay of a real check,” and the log displays times in the visitor's time zone. [Stage 3.11 notes](docs/stages/03.md#stage-311-check-progress-and-local-time).

Stage 3.12 turns those stages into a walkthrough. The evidence pane follows live progress until the visitor picks a step. Back, Next and arrow keys navigate the stages, and the log scrolls to the end when the run finishes. [Stage 3.12 notes](docs/stages/03.md#stage-312-check-walkthrough).

The Stage 3.12 status-tag follow-up gives the selected step a yellow fill, completed and failed steps green and red labels, clearer muted waiting text, square corners and larger status words. The branch task is recorded in the [ledger](docs/evidence/ledger.md#stage-312-status-tags).

Stage 3.13 adds three public demo repositories and permanently archives their live reports alongside the existing two real reports. `/examples` shows all five real reports before the five practice reports. The build-step case earned Verified fix, the server answered HTTP 200, and the code syntax error remained Unverified with no README diff. The five reports record $0.006652 total AI cost. [Stage 3.13 notes](docs/stages/03.md#stage-313-permanent-real-reports), [ledger](docs/evidence/ledger.md#stage-313-permanent-real-reports).

Stage 3.14 makes the home page README preview replay its animation, pause on hover, highlight checked lines in yellow, and respect reduced-motion preferences. Passed, Failed and fixed line labels now use colored tags. Tests, lint, typecheck and whitespace checks passed; the branch push is recorded in the [ledger](docs/evidence/ledger.md#stage-314-home-readme-animation-and-status-tags). No deployment was made.

Stage 3.15 restores blue underlined text links, fixes report action hover contrast, highlights the current home section in the yellow menu, and adds a GitHub menu button. The branch push and checks are recorded in the [ledger](docs/evidence/ledger.md#stage-315-links-button-contrast-and-navigation). No deployment was made.

Stage 3.16 strengthens the light-mode home README labels and stamp, softens and shortens its replay, gives the five real examples clear cards above quieter practice reports, matches the home result tags, adds contextual Back links, and places “© 2026 Satish” beside GitHub in the footer. Both themes and a narrow layout were checked locally. [Stage 3.16 notes](docs/stages/03.md#stage-316-readme-examples-and-inner-page-navigation), [ledger](docs/evidence/ledger.md#stage-316-readme-examples-and-inner-page-navigation). No deployment was made.

Stage 3.17 makes inner-page navigation go to Home or All examples, adds replay and real-check retry actions, and uses the archived missing-build report for “Try a broken README.” The result now explains the README, failure, edit and clean proof in plain language. [Stage 3.17 notes](docs/stages/03.md#stage-317-navigation-replay-and-report-story), [ledger](docs/evidence/ledger.md#stage-317-navigation-replay-and-report-story). No deployment was made.

Stage 3.18 slows and adds visibility-aware controls to both home README animations. The report preview cycles through the README change, Fixed README and Verified fix stamp; reduced-motion users see still previews. [Stage 3.18 notes](docs/stages/03.md#stage-318-home-readme-replay-controls), [ledger](docs/evidence/ledger.md#stage-318-home-readme-replay-controls). No deployment was made.

Stage 3.19 shows the saved source-code diagnosis and plain-language syntax error on the report and check screens, hides the report time when no duration is saved, and makes a click on the home README preview reveal the complete marked state. [Stage 3.19 notes](docs/stages/03.md#stage-319-report-diagnosis-and-readme-completion), [ledger](docs/evidence/ledger.md#stage-319-report-diagnosis-and-readme-completion). No deployment was made.

Stage 3.20 makes saved diagnoses the check failure text, removes the demo-specific source error rule, lists all five real reports on the home page, and clarifies Linux and npm support. It tightens home spacing, aligns check and report widths with the menu, and improves the phone README tags. [Stage 3.20 notes](docs/stages/03.md#stage-320-saved-diagnosis-and-clearer-examples), [ledger](docs/evidence/ledger.md#stage-320-saved-diagnosis-and-clearer-examples). No deployment was made.

Stage 3.21 hides failure banners on proven reports, keeps them available from Sandbox 1 and AI fix, uses short diagnosis-waiting copy, and limits phone README marks to symbols. It also records corrected reference authorship and archived token totals for Stages 3.7–3.12. [Stage 3.21 notes](docs/stages/03.md#stage-321-verified-banner-and-mobile-readme-marks), [ledger](docs/evidence/ledger.md#stage-321-verified-banner-and-mobile-readme-marks). No deployment was made.

Stage 3 closeout raises live Supabase admission to 5 checks per visitor per rolling hour and 30 site-wide per rolling day. The Build branch has the matching messages. The PR review surfaced four issues in setup selection, HTTP readiness and classification retries, all fixed and checked on the branch. The app release follows maintainer review. [Stage notes](docs/stages/03.md#stage-3-closeout-and-check-limits), [Stage 3 Build PR](https://github.com/satish191821/MistClone/pull/3).

Stage 3.22 refines the home input and examples, adds the badge and terminal previews, footer and Back to top link, and moves square report retry buttons beside the verdict. Checked both themes and phone-width layouts using saved replays. [Stage 3.22 notes](docs/stages/03.md#stage-322-home-and-report-polish), [ledger](docs/evidence/ledger.md#stage-322-home-and-report-polish).

The Stage 3.22 follow-up adds four report rows and an in-flow check outcome box. Home and Examples open a short saved replay with Skip to result, and inspection pauses playback. Shared report links and reduced-motion visits go straight to the result. [Stage notes](docs/stages/03.md#stage-322-replay-and-check-outcomes), [ledger](docs/evidence/ledger.md#stage-322-replay-and-check-outcomes).

The Stage 3.22 footer and diagnosis follow-up brings back the saved cause under the report's error, gives unverified reports an explanation and a next step, and keeps the footer compact. [Stage notes](docs/stages/03.md#stage-322-minimal-footer-and-report-diagnoses), [ledger](docs/evidence/ledger.md#stage-322-minimal-footer-and-report-diagnoses).

Run `npm run dev` to exercise live checks locally. The [design](docs/design.md) defines the workflow, API, data, quotas and build order. The clean run of MistClone's own README belongs to Stage 4.

The GeeksforGeeks × OpenAI submission calls for a public GitHub repo with history and `AGENTS.md`, a Codex Evidence Pack, and a live URL or runnable release. The participant is planning for **31 December**. The exact cutoff and six intermediate stage names still need confirmation from workshop materials.

The closeout chat used `gpt-6-luna` medium for the initial documentation pass at the participant’s request for speed, then `gpt-6.2-sol` medium for the repository audit and log reconciliation. The scribe used `gpt-6-luna` low and the reviewer used `gpt-6.3-astra` medium. [Task ledger](docs/evidence/ledger.md#close-stage-2).

## Read these first

1. [AGENTS.md](AGENTS.md) for contributor rules, commit format, and evidence updates.
2. [REQUIREMENTS.md](REQUIREMENTS.md) for project scope, acceptance criteria, and links to the design decisions.
3. [Problem and competitors](docs/problem.md) for positioning. The repair loop already exists in other tools. MistClone's focus is a shareable record of the exact diff and both runs at one pinned commit.
4. [Stage 1 notes](docs/stages/01.md), [Stage 2 brief](docs/stages/02.md), and the [Codex Evidence Pack](CODEX_EVIDENCE_PACK.md) for decisions, stage skills, and proof of work.

Keep the participant's prompt or a sanitized excerpt, the selected Codex model and reasoning effort, tool use, and verification in the evidence pack. In Build, the `gpt-6.2-sol` main chat manages feature threads and delegates to internal agents; log the main model and effort and each agent's independently selected model and effort. Use test doubles for external APIs and keep secrets and raw traces out of Git. This Windows setup has AgentTrace v0.146.0. The user confirmed hooks are approved; this does not establish that live capture has been verified. The `helper` role uses Luna low for grouped small edits only in assigned files, never security or core logic. Git ignores `.agent-traces/`.

The project team has ten defined roles: architect, automator, builder, documenter, helper, releaser, researcher, reviewer, scribe, and tester. The `helper` role is now in `.codex/agents/helper.toml` with participant permission; all ten defined roles are in `.codex/agents/`. It contains eight lifecycle skills in `.agents/skills/`: mistclone-automate, mistclone-build, mistclone-deploy, mistclone-design, mistclone-document, mistclone-review, mistclone-test, and mistclone-understand. The allowed Addy skills are `security-and-hardening`, `ci-cd-and-automation`, `api-and-interface-design`, `git-workflow-and-versioning`, and `documentation-and-adrs`. Stage 2 evidence records four personal roles: Codebase Onboarding Engineer, DX Engineer, UI Designer, and UI Finish-Gate Reviewer.

## Starter prompt for a new chat

> Continue MistClone in `D:\MistClone` on `stage/06-document`. Read `AGENTS.md`, `handover.md`, `REQUIREMENTS.md`, `CODEX_EVIDENCE_PACK.md`, and `docs/stages/06.md`. Use `$mistclone-document` and check the remaining Stage 6 items.
