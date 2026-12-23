# MistClone Codex Evidence Pack

## Challenge checklist

The GeeksforGeeks 1-Month Build Challenge screenshot lists a solo project across eight lifecycle stages and a deadline one month after the workshop. The participant is planning for **31 December**.

| Submission item | Status | Evidence |
| --- | --- | --- |
| Public GitHub repository with commit history and `AGENTS.md` | Published | [MistClone on GitHub](https://github.com/satish191821/MistClone) is public and includes [AGENTS.md](AGENTS.md). |
| Codex Evidence Pack covering stages and models used | In progress | [Task ledger](#task-ledger) and [stage evidence](#stage-notes). |
| Live URL or runnable release | Pending | A live website is the planned target. |

## Judging criteria

| Criterion | Points | Evidence to review |
| --- | ---: | --- |
| Lifecycle Coverage and Depth | 30 | [Stage index](#lifecycle-stages) and [task results](#task-ledger). |
| Codex Capability Use and Fit | 25 | Capabilities used and results in the [task ledger](#task-ledger). |
| Model and Reasoning-Effort Discipline | 20 | Model, effort, and recorded selection rationale in the [task ledger](#task-ledger). |
| Working Result and Engineering Craft | 15 | [Acceptance criteria](REQUIREMENTS.md#core-flow-and-acceptance-criteria). Application runs and release evidence are pending. |
| Problem Worth Solving and Originality | 10 | [Problem, audience, and competitor comparison](docs/problem.md). |

## Task ledger

Dates use the local Git commit date. The first four tasks landed in one baseline commit. Links marked local resolve on GitHub after publication.

| Date | Stage | Task | Model | Effort | Why this model and effort | Codex features used | Result | How it was checked | Commit link |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 2026-12-23 | Understand | Write contributor guide | unknown | unknown | unknown | Workspace editing | Created `AGENTS.md` | Read the file back from the project folder | [3532e47](https://github.com/satish191821/MistClone/commit/3532e4744bf0d4efed62065af1dd6079ec7f2e8e) |
| 2026-12-23 | Understand | Gather requirements and start evidence pack | `gpt-6.2-sol` | medium | unknown | Screenshot interpretation, repository inspection, workspace editing | Drafted requirements, acceptance criteria, and judging checklist | Checked the brief and challenge screenshot and verified Markdown links | [3532e47](https://github.com/satish191821/MistClone/commit/3532e4744bf0d4efed62065af1dd6079ec7f2e8e) |
| 2026-12-23 | Understand | Set up stage files and skills | unknown | unknown | unknown | `skill-creator`, documentation lookup, workspace editing | Created eight stage files and eight repository skills | Validated all eight skills and checked local links | [3532e47](https://github.com/satish191821/MistClone/commit/3532e4744bf0d4efed62065af1dd6079ec7f2e8e) |
| 2026-12-23 | Understand | Initialize local Git repository | `gpt-6.2-sol` | medium | unknown | `mistclone-understand`, Git CLI | Added `.gitignore` and committed the baseline on `main` | Checked ignore rules, staged file list, and clean working tree | [3532e47](https://github.com/satish191821/MistClone/commit/3532e4744bf0d4efed62065af1dd6079ec7f2e8e) |
| 2026-12-23 | Understand | Set verification, stack, and contributor rules | `gpt-6.2-sol` | medium | unknown | `mistclone-understand`, Git CLI | Recorded the clean full rerun rule and stack on `stage/01-understand` | Reviewed the four-file diff and checked the `AGENTS.md` line limit | [953238c](https://github.com/satish191821/MistClone/commit/953238c614852d1faf5fdf4dd8bbd96cf7b89500) |
| 2026-12-24 | Understand | Publish the repository and branches | unknown | unknown | unknown | GitHub connector, GitHub CLI, Git CLI | Published `main` and `stage/01-understand` with their history | Verified public visibility, default branch, and remote commit IDs | [82445df](https://github.com/satish191821/MistClone/commit/82445dfb8597ced3b3a8c42d0da4579f169ff2c1) |
| 2026-12-24 | Understand | Research competitors and close Stage 1 | `gpt-6.1-terra` | medium | Participant specified both. Rationale unknown. | `mistclone-understand`, web search, read-only GitHub CLI | Compared seven tools, finalized Node.js/npm scope, and added commit format | Inspected public documentation and source and validated the local docs | [e220bf6 · local](https://github.com/satish191821/MistClone/commit/e220bf63ce104eed7f6e3a63f94e392e13c78de0) |
| 2026-12-24 | Understand | Install Stage 1 tools | `gpt-6.2-sol` | medium | Participant kept the current selection. Rationale unknown. | Plugin directory search, `skill-installer` guidance, Codex marketplace CLI, upstream installer | Installed AgentTrace and two Agency Agents roles and ignored raw traces | Verified static hooks, CLI version, both TOML files, and Git ignore rules | [b48cd51 · local](https://github.com/satish191821/MistClone/commit/b48cd51b9774f5b45a825aa54e555ec4fcd44635) |
| 2026-12-24 | Understand | Prepare and commit project handover | `gpt-6.2-sol` | medium | Existing selection recorded. Participant specified both for the commit. Rationale unknown. | Codex project metadata, workspace editing, Git CLI | Added `handover.md` with project context and starter prompt | Checked the local project root, Git remote, branch, Markdown links, and staged files | [8d28298 · local](https://github.com/satish191821/MistClone/commit/8d28298211d9f8e05aaed29eedd9d198ceaa1e07) |
| 2026-12-24 | Understand | Rework evidence pack for judges | `gpt-6.2-sol` | medium | Participant specified both. Rationale unknown. | `mistclone-understand`, repository history inspection, workspace editing | Added this ledger and a rule to update it before each commit | Cross-checked dates, commits, model evidence, table rows, and local links | [Locate the local commit](#locate-the-ledger-commit) |

## Lifecycle stages

We use these eight stage names and will rename them if the official list differs.

| Stage | Evidence file | Codex skill | Status |
| --- | --- | --- | --- |
| 1. Understand | [Stage 01](docs/stages/01.md) | [mistclone-understand](.agents/skills/mistclone-understand/SKILL.md) | Complete |
| 2. Design | [Stage 02](docs/stages/02.md) | [mistclone-design](.agents/skills/mistclone-design/SKILL.md) | Planned |
| 3. Build | [Stage 03](docs/stages/03.md) | [mistclone-build](.agents/skills/mistclone-build/SKILL.md) | Planned |
| 4. Test | [Stage 04](docs/stages/04.md) | [mistclone-test](.agents/skills/mistclone-test/SKILL.md) | Planned |
| 5. Review | [Stage 05](docs/stages/05.md) | [mistclone-review](.agents/skills/mistclone-review/SKILL.md) | Planned |
| 6. Document | [Stage 06](docs/stages/06.md) | [mistclone-document](.agents/skills/mistclone-document/SKILL.md) | Planned |
| 7. Deploy | [Stage 07](docs/stages/07.md) | [mistclone-deploy](.agents/skills/mistclone-deploy/SKILL.md) | Planned |
| 8. Automate | [Stage 08](docs/stages/08.md) | [mistclone-automate](.agents/skills/mistclone-automate/SKILL.md) | Planned |

## Stage notes

### Stage 1 — Understand

- **Brief.** Check a public GitHub README on a clean machine, show the first failure, and verify the exact documentation diff with a full setup rerun on a second clean machine at the same commit. V1 covers Node.js projects with an npm lockfile. [Requirements](REQUIREMENTS.md) and [Stage 1 decisions](docs/stages/01.md).
- **Competitor finding.** README Proof and `readme-ci` already repair and rerun README steps. MistClone focuses on a shareable report tying the exact diff, pinned commit, and both runs together. The comparison used documentation and source, and hosted behavior was not tested. [Competitor review](docs/problem.md).
- **Evidence limit.** Stage 1 verified documentation and tooling. Product runs, tests, and deployment evidence are pending.

### Stage 1 tools

- **Participant request.** Install AgentTrace from its marketplace, keep its logs out of Git, and install the DX Engineer and Codebase Onboarding Engineer roles from Agency Agents. Record the prompt, model, effort, and checks.
- **Installation evidence.** AgentTrace plugin and CLI v0.146.0 passed static checks for all nine hooks. Hook trust and live capture remain unverified. Both Agency Agents TOML files parsed and matched the upstream converter output. [AgentTrace setup](https://github.com/Siddhant-K-code/agent-trace/blob/main/docs/codex-plugin.md), [Agency Agents source revision](https://github.com/msitarzewski/agency-agents/commit/b279797b8f4427a466657b6e051cc329c1374a5b), and [ignore rules](.gitignore).

### Project handover

- **Participant request.** Add a project file so a new Codex chat can find the workspace, GitHub repository, and current project context. The [handover](handover.md) includes project state, design questions, and a starter prompt.

### Evidence ledger update

- **Participant request.** Commit the handover, then make the evidence pack easy to score with a per-task ledger, concise stage notes, and a contributor rule to record tasks before committing.

#### Locate the ledger commit

The commit containing this row receives its hash after the file is recorded. Find it locally with `git log -1 --format=%H --grep="^understand: evidence pack ledger$" stage/01-understand`.
