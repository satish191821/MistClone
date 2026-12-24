---
name: mistclone-document
description: Write reviewer-facing MistClone usage and setup documentation grounded in the working build.
---

# Document MistClone

## Read first

Read `AGENTS.md`, `REQUIREMENTS.md`, `docs/design.md`, `docs/stages/06.md`, actual npm scripts, and the latest test evidence.

## Steps

1. Explain who MistClone serves, the supported README shape, and what an unsupported result means.
2. Document prerequisites and the actual install, local run, build, and verification commands. Ask the tester for evidence of running the documented setup.
3. Show the demo entry point or runnable release and explain the pinned commit, first failure, exact diff, both runs, and the scope of a Verified fix.
4. Use `documentation-and-adrs` where relevant. Check the README, stage notes, screenshots or example reports, and all links against the working build.

## Outputs

`README.md`, any relevant release or usage notes under `docs/`, and `docs/stages/06.md` with setup verification evidence.

## Done check

A reviewer can follow the documented setup or open a working demo and correctly interpret both runs and the verification result.

## Do not

Invent commands or service availability, include secrets or private report data, or change application source while documenting.

This stage is done only when every box in the checklist in `docs/stages/06.md` is ticked. Tick the boxes in the same commit as the work.
Start only the agents this task needs. Options: `documenter`, `scribe`.
Specialist: Technical Writer + DX Engineer.
End of task: append the ledger row, then commit.
