# MistClone Codex Evidence Pack

## Challenge checklist

The GeeksforGeeks 1-Month Build Challenge screenshot lists a solo project across eight lifecycle stages and a deadline one month after the workshop. The participant is planning for **31 December**.

| Submission item | Status | Evidence |
| --- | --- | --- |
| Public GitHub repository with commit history and `AGENTS.md` | Published | [MistClone on GitHub](https://github.com/satish191821/MistClone) is public and includes [AGENTS.md](AGENTS.md). |
| Codex Evidence Pack covering stages and models used | In progress | [Task ledger](docs/evidence/ledger.md) and [stage evidence](#stage-notes). |
| Live URL or runnable release | Pending | A live website is the planned target. |

## Judging criteria

| Criterion | Points | Evidence to review |
| --- | ---: | --- |
| Lifecycle Coverage and Depth | 30 | [Stage index](#lifecycle-stages) and [task results](docs/evidence/ledger.md). |
| Codex Capability Use and Fit | 25 | Capabilities used and results in the [task ledger](docs/evidence/ledger.md). |
| Model and Reasoning-Effort Discipline | 20 | Model, effort, and recorded selection rationale in the [task ledger](docs/evidence/ledger.md). |
| Working Result and Engineering Craft | 15 | [Acceptance criteria](REQUIREMENTS.md#core-flow-and-acceptance-criteria). Application runs and release evidence are pending. |
| Problem Worth Solving and Originality | 10 | [Problem, audience, and competitor comparison](docs/problem.md). |

## Lifecycle stages

We use these eight stage names and will rename them if the official list differs.

| Stage | Evidence file | Codex skill | Status |
| --- | --- | --- | --- |
| 1. Understand | [Stage 01](docs/stages/01.md) | [mistclone-understand](.agents/skills/mistclone-understand/SKILL.md) | Complete |
| 2. Design | [Stage 02](docs/stages/02.md) | [mistclone-design](.agents/skills/mistclone-design/SKILL.md) | In progress |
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

### Stage 2 agent setup, part 1

- **Participant request.** “Use the mistclone-design skill. We are setting up our own agent team for this project, this is part 1.” Open the Stage 1 PR and request Codex review, branch from Stage 1, verify the project config against official docs, configure Context7, rewrite the contributor guide, and move the ledger. Defer custom agent files and app code.
- **Selected model and effort.** `gpt-6.2-sol`, medium, as specified by the participant. Used the stage skill to record design evidence, the official docs for config verification, GitHub CLI for the PR and review request, Git for the branch, and the Codex app tools to attach the PR and title the chat.
- **Tool changes.** Added Context7 to the project config. This task involved no separate tool installations.
- **Result.** [Stage 1 draft PR](https://github.com/satish191821/MistClone/pull/1), [review request](https://github.com/satish191821/MistClone/pull/1#issuecomment-8006161920), [config decisions and checks](docs/stages/02.md#agent-system-part-1), and [ledger entry](docs/evidence/ledger.md#stage-2-agent-setup-part-1).

### Stage 2 agent boundaries and commands

- **Participant request.** Keep `AGENTS.md` under 80 lines, specify the initial npm commands, add always/ask/never boundaries and the stage PR format, and remove the account-access instruction.
- **Result.** Used `mistclone-design` with `gpt-6.2-sol` at medium effort to update the guide and verified its scope, line count, links, and whitespace. [Stage notes](docs/stages/02.md#agent-boundaries-and-commands) and [ledger entry](docs/evidence/ledger.md#stage-2-agent-boundaries-and-commands).

### Stage 2 checklist

- **Participant request.** Record the 18 Design tasks as a numbered checklist and check off the three items already done.
- **Result.** Recorded all 18 items in order and verified that only items 1–3 are checked. Used `gpt-6.2-sol` at medium effort for file editing and followed `mistclone-design` for stage evidence. [Checklist](docs/stages/02.md#checklist) and [ledger entry](docs/evidence/ledger.md#stage-2-checklist).

### Checklist rule in stage skills

- **Participant request.** Add one line to every lifecycle skill requiring all boxes in its stage checklist to be ticked and each box to be ticked in the commit that completes its work.
- **Result.** Used `mistclone-design` with `gpt-6.2-sol` at medium effort. Verified the single-line addition and stage path in all eight skills. [Stage notes](docs/stages/02.md#checklist-rule-in-stage-skills) and [ledger entry](docs/evidence/ledger.md#checklist-rule-in-stage-skills).

### Nine project agents

- **Participant request.** Merge `origin/main`, create the nine project roles from the spec and stage table, keep the tester’s live E2B run manual, and verify the role files and Plus model availability.
- **Result.** Used `mistclone-design` with `gpt-6.2-sol` at medium effort, Context7 and OpenAI docs for the role schema, Git for the merge, and the Codex CLI catalog and Plus docs for the model check. All nine files parsed and matched the spec. [Stage notes](docs/stages/02.md#nine-project-agents) and [ledger entry](docs/evidence/ledger.md#nine-project-agents).

### Specialists and agent smoke test

- **Participant request.** Add specialist routing, an external-content boundary, and lifecycle skill instructions. Spawn three configured roles, verify them in `/subagents`, and have the scribe write the ledger row.
- **Result.** Used `mistclone-design` with `gpt-6.2-sol` at medium effort. The interactive picker listed all three requested roles. They answered read-only tasks from worktree excerpts after direct access failed in the nested Windows runtime. [Stage notes](docs/stages/02.md#specialists-and-agent-smoke-test) and [ledger entry](docs/evidence/ledger.md#specialists-and-agent-smoke-test).

### Complete agent setup

- **Participant request.** Install the Addy plugin and limit MistClone to five of its skills, tune and archive personal agents, rewrite the eight lifecycle skills, and add requirements-based checklists.
- **Model and tools.** Used `gpt-6.2-sol` at medium effort to coordinate the eight recipe edits and verify the local setup. Used `mistclone-design`, the plugin-management skill, the Codex CLI for the marketplace install, and the project scribe for the ledger.
- **Result.** Verified the five allowed skill manifests and four retained role TOMLs, checked the backup hashes during the move, and reviewed checklist states against the evidence. [Stage notes](docs/stages/02.md#complete-agent-setup) and [ledger entry](docs/evidence/ledger.md#complete-agent-setup).

### Model and agent rules

- **Participant request.** Stage 2.2: use one task per thread, select the cheapest suitable model, start subagents without inherited context and specify files to read, avoid unnecessary delegation, and distinguish main-chat from independently selected agent models in the ledger. Test three role/model pairs with no edits.
- **Model and tools.** Used `gpt-6.2-sol` at medium effort, `mistclone-design`, the collaboration model catalog and spawning tools, and workspace editing. The three read-only agents used their configured models: researcher Luna low, architect Astra medium, and builder Sol medium; all confirmed directly opening `REQUIREMENTS.md`. Astra tested the existing configuration as an explicit smoke-test exception to the cost rule.
- **Result.** Updated the contributor guide and recorded the standalone agent results and test limits. [Stage notes](docs/stages/02.md#model-and-agent-rules) and [ledger entry](docs/evidence/ledger.md#model-and-agent-rules).
