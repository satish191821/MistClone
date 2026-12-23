# MistClone Codex Evidence Pack

## Challenge checklist

Source: GeeksforGeeks 1-Month Build Challenge screenshot provided by the participant. The challenge calls for a solo project covering eight lifecycle stages from **Understand** to **Automate**. The screenshot gives the deadline as one month from the workshop date. The participant is planning for **31 December**. The exact submission cutoff and six intermediate stage names still need the workshop materials.

| Submission item | Status | Evidence |
| --- | --- | --- |
| Public GitHub repository with commit history and `AGENTS.md` | Published | [MistClone on GitHub](https://github.com/satish191821/MistClone) is public and includes [AGENTS.md](AGENTS.md). |
| Codex Evidence Pack covering stages and models used | In progress | This file starts with Stage 1. |
| Live URL or runnable release | Pending | A live website is the planned target. |

## Lifecycle stages

The screenshot confirms Understand and Automate. The six middle rows are working labels and will be reconciled with the workshop sequence. Each stage has an evidence file and a dedicated repository-local Codex skill. The stage file records actual usage and results as work happens.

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

From the workspace, mention the skill name for the current stage, for example `$mistclone-understand`. Record any connector, MCP tool, or dedicated review agent in the stage where it actually contributes.

## Judging criteria

| Criterion | Points | Evidence to capture as work progresses |
| --- | ---: | --- |
| Lifecycle Coverage and Depth | 30 | Artifacts, decisions, and outcomes for all eight stages. |
| Codex Capability Use and Fit | 25 | Concrete examples showing what each capability contributed to the task. |
| Model and Reasoning-Effort Discipline | 20 | Actual model and effort per task where visible, the reason for each selection or change, and the result. |
| Working Result and Engineering Craft | 15 | Reproducible failure and repair runs, test results, and live URL or runnable release. |
| Problem Worth Solving and Originality | 10 | User problem, a concrete case of README drift, and a report showing a tested fix. |

## Stage 1 — Understand

- **Participant brief.** Define MistClone around a recurring contributor problem. Check public GitHub README setup on a clean cloud runner, show the first failure live, suggest a documentation change, and verify it in a clean rerun.
- **Codex task.** Inspect the workspace, read the supplied judging screenshot, turn the brief into acceptance criteria, and establish how future work will be recorded.
- **Model and effort.** The participant confirmed `gpt-6.2-sol` with medium effort for the earlier Stage 1 work and specified `gpt-6.1-terra` with medium effort for the competitor review and closeout.
- **Capabilities used.** Repository inspection established the local starting point. Screenshot interpretation captured the submission requirements. Workspace editing made the requirements and evidence repeatable across sessions.
- **Decisions and artifacts.** [REQUIREMENTS.md](REQUIREMENTS.md) records the strict verified-fix rule, the report contents, the Node.js/npm-only scope, and the participant's stack choices. [AGENTS.md](AGENTS.md) records contributor rules and the stage-prefixed commit format with its Codex model and effort line.
- **Verification.** Documentation review only. Application runs, tests, and deployment evidence are pending implementation.
- **Stage kickoff.** Used the [Understand skill](.agents/skills/mistclone-understand/SKILL.md) to review the product scope and the Git CLI to record the local baseline. See the [stage evidence](docs/stages/01.md) for the two-run verification rule and open scope decision.
- **2026-12-23 follow-up.** On `stage/01-understand`, used `mistclone-understand` to record the strict clean rerun, the selected stack and model roles, and the rules for tests, secrets, and commit subjects. Verified the documentation diff, file scope, and `AGENTS.md` line count. [Stage 1 decisions](docs/stages/01.md#2026-12-23--requirements-decisions)
- **Repository publication.** Codex used the GitHub connector to confirm the account and GitHub CLI and Git to publish both branches. Verified the repository is public, with `main` as the default branch and the requirements commit on `stage/01-understand`. [Baseline commit](https://github.com/satish191821/MistClone/commit/3532e4744bf0d4efed62065af1dd6079ec7f2e8e) and [Stage 1 requirements commit](https://github.com/satish191821/MistClone/commit/953238c614852d1faf5fdf4dd8bbd96cf7b89500).
- **Competitor review and closeout.** Used `mistclone-understand`, web search, and GitHub source reads to check what tools repair and rerun. Recorded direct overlap, distinguished verification of suggested commands from verification of the applied README diff, and finalized the initial Node.js/npm scope. The evidence is source-based. Competitor tools and hosted workflows were not run. [Comparison](docs/problem.md) and [Stage 1 closeout](docs/stages/01.md#competitor-review-and-closeout).

### Stage 1 tools

- **Participant prompt.** “install the agentTrace from marketplace and keep it logs out of git” and “install the DX enginer and codebase onboad enginner from agency agents github repo by msitarzewski”. The participant also asked to record the prompt, model, reasoning effort, installations, and evidence in Git.
- **Model and effort.** `gpt-6.2-sol`, medium effort. The participant referred to the current selection, which was confirmed in Codex thread settings.
- **AgentTrace.** Installed and enabled `agent-strace@agent-trace` v0.146.0 from the publisher's Codex marketplace. Installed the matching CLI v0.146.0 and made its user Scripts directory available on PATH for new sessions. [Codex plugin guide](https://github.com/Siddhant-K-code/agent-trace/blob/main/docs/codex-plugin.md)
- **Trace verification.** The static verification found the executable and all nine configured hooks. Hook trust and live capture remain unverified. Git ignore checks covered `.agent-traces/` at the repository root and in nested directories. [Ignore rules](.gitignore)
- **Agency Agents.** Used the upstream Codex converter and installer to install only DX Engineer and Codebase Onboarding Engineer into `~/.codex/agents/`. Verified that both installed TOML files parse and match the generated files. The DX role helps review onboarding friction, and the onboarding role maps project structure and setup using source evidence. [Codex integration guide](https://github.com/msitarzewski/agency-agents/blob/main/integrations/codex/README.md) and [source revision](https://github.com/msitarzewski/agency-agents/commit/b279797b8f4427a466657b6e051cc329c1374a5b).

### Project handover

- **Participant prompt.** Create `handover.md` in the project files so a new Codex chat can find the working folder, GitHub repository, and project context.
- **Model and effort.** `gpt-6.2-sol`, medium effort, confirmed in Codex thread settings.
- **Work and checks.** Used Codex project metadata and local Git to confirm the project root, remote, and branch. Created a [root-level handover](handover.md) with the verified-fix rule, scope, stack, stage status, next design decisions, and a starter prompt. Linked it from [AGENTS.md](AGENTS.md).

## Evidence for subsequent stages

For each stage, add the official stage name, participant brief, model and reasoning effort, capability used and why, decisions, links to artifacts or commits, and the actual verification outcome. Add a short prompt excerpt or sanitized screenshot when it helps reviewers assess the work. Mark gaps explicitly. A skill is a reusable workflow guide. MCP is a standard that can expose tools or data to Codex. A connector links Codex to an external service such as GitHub. Record these when they contribute to the work. Keep account details, tokens, and private links out of the submission.
