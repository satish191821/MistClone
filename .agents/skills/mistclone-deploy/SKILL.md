---
name: mistclone-deploy
description: Prepare and verify publication of MistClone to the chosen platform or as a runnable release.
---

# Deploy MistClone

## Read first

Read `AGENTS.md`, `REQUIREMENTS.md`, `docs/stages/07.md`, release notes, and the latest Build, Test, and Review evidence.

## Steps

1. Confirm the release commit and prerequisites on main. Ask the maintainer before working with environment variables and confirm configuration without exposing values.
2. Deploy the Next.js build to Vercel or prepare the approved runnable release. Record the tested revision and public entry point.
3. Exercise the public submission flow on the demo fixture. Confirm the first failure, exact README diff, both runs, and final verification status in a shareable report.
4. Record the outcome and any release gaps. Use `git-workflow-and-versioning` where relevant and follow the maintainer’s process for the tag and public links.

## Outputs

`docs/stages/07.md`, a production URL or runnable release link, and sanitized smoke-test evidence tied to the tested revision.

## Done check

A public URL or runnable release works from a clean client and the shared report shows the correct end-to-end outcome.

## Do not

Push directly to main, deploy an unapproved revision, print environment variable values, or claim success before exercising the published entry point.

This stage is done only when every box in the checklist in `docs/stages/07.md` is ticked. Tick the boxes in the same commit as the work.
Start only the agents this task needs. Options: `releaser`, `scribe`.
Specialist: None.
End of task: append the ledger row, then commit.
