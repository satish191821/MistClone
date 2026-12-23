# MistClone Handover

## Workspace and GitHub

| Item | Where to find it |
| --- | --- |
| Codex project | **MistClone**, a local Windows project |
| Working folder | `D:\MistClone` (PowerShell) |
| Public GitHub repo | [satish191821/MistClone](https://github.com/satish191821/MistClone) |
| Git remote | `origin` → `https://github.com/satish191821/MistClone.git` |
| Default branch | `main` |
| Current branch | `stage/01-understand` |

Start new Codex chats from the existing **MistClone** project and use the local folder for the latest work. Run `git status --short --branch` and `git log -5 --oneline --decorate` to check the live state. When this handover was written, local Stage 1 was two commits ahead of GitHub: `e220bf6` for the competitor review and `b48cd51` for tool setup.

## What we're building

MistClone helps maintainers catch README setup failures before new contributors encounter them. A user pastes a public GitHub URL. MistClone pins the commit, runs the README setup in a clean sandbox, streams output, and stops at the first failure. It proposes a README diff and shares a report with the baseline and verification runs.

**V1 scope:** Public Node.js repositories with an npm lockfile and one linear Linux setup flow documented in fenced shell blocks.

**Verification rule:** Apply the exact README diff to a temporary copy of the same pinned commit. Start a second clean sandbox with the same runtime profile and no state carried over. Show **Verified fix** only when the full amended setup passes from step one. Required steps that fail, are skipped, or do not complete leave the fix unverified.

**Selected stack:** Next.js and TypeScript on Vercel, E2B for sandbox runs, Supabase for run and report data, and the OpenAI API. The planned application models are `gpt-6-luna` for classifying README steps and `gpt-6.2-sol` for explaining failures and fixes. Check their API IDs and account availability during Design.

## Status and next stage

Stage 1 **Understand** is complete. The repo contains requirements, research, lifecycle notes, and eight stage skills. Application implementation has yet to start. The next stage uses `$mistclone-design` and records the architecture in `DESIGN.md`. Decide how to select README steps, determine readiness for long-running commands, isolate E2B runs, stream logs, and control what shareable reports expose or retain. Check service availability, limits, and cost.

The GeeksforGeeks × OpenAI submission calls for a public GitHub repo with history and `AGENTS.md`, a Codex Evidence Pack, and a live URL or runnable release. The participant is planning for **31 December**. The exact cutoff and six intermediate stage names still need confirmation from workshop materials.

## Read these first

1. [AGENTS.md](AGENTS.md) for contributor rules, commit format, and evidence updates.
2. [REQUIREMENTS.md](REQUIREMENTS.md) for project scope, acceptance criteria, and open design decisions.
3. [Problem and competitors](docs/problem.md) for positioning. The repair loop already exists in other tools. MistClone's focus is a shareable record of the exact diff and both runs at one pinned commit.
4. [Stage 1 notes](docs/stages/01.md), [Stage 2 brief](docs/stages/02.md), and the [Codex Evidence Pack](CODEX_EVIDENCE_PACK.md) for decisions, stage skills, and proof of work.

Keep the participant's prompt or a sanitized excerpt, the selected Codex model and reasoning effort, tool use, and verification in the evidence pack. Use test doubles for external APIs and keep secrets and raw traces out of Git. This Windows setup has AgentTrace v0.146.0 and the DX Engineer and Codebase Onboarding Engineer roles. AgentTrace passed its static setup check. Hook trust and live capture still need confirmation. Git ignores `.agent-traces/`.

## Starter prompt for a new chat

> Continue MistClone in `D:\MistClone`. Read `handover.md`, `AGENTS.md`, `REQUIREMENTS.md`, and `CODEX_EVIDENCE_PACK.md` first. Check the current branch and local changes. Stage 1 is complete. Use `$mistclone-design` for the next design task and update the evidence pack with the prompt, model, effort, and work performed.
