# Repository Guidelines

## Project Setup

Document the project layout and prerequisites when the first implementation lands. Identify where contributors should place source code, tests, and assets as those directories are introduced. Record the actual commands for building, running locally, and testing once they are available.

## Stack

- Use Next.js with TypeScript on Vercel, E2B sandboxes for setup runs, and Supabase for run and report data.
- Use the OpenAI API with `gpt-6-luna` to classify README steps and `gpt-6.2-sol` to explain failures and suggested fixes.
- Never commit secrets. Keep credentials in local or deployment environment configuration.

## Coding Style

Use descriptive names and keep changes focused on a single purpose. Follow the style of the files you edit. When introducing a formatter or linter, check in its configuration and document how contributors should run it.

## Testing

Verify behavior changes using the checks available for the code you modify. When you add tests, give them names that describe the behavior they cover. In your pull request, record the checks you ran and explain any verification gaps.

Tests must never call real APIs. Use deterministic fixtures or test doubles for external services.

## Challenge Evidence

Use [REQUIREMENTS.md](REQUIREMENTS.md) for product scope and acceptance criteria. Start from the [stage index](CODEX_EVIDENCE_PACK.md#lifecycle-stages) and use the Codex skill linked from the active stage. Update the stage file and the [Codex Evidence Pack](CODEX_EVIDENCE_PACK.md) as work progresses. Record the task, model and reasoning effort when known, capability used and why, consequential decisions, artifacts, and actual verification results. Keep private information out of material intended for the public repository.

Before committing each task, append one row to the [task ledger](CODEX_EVIDENCE_PACK.md#task-ledger). Record the participant's prompt or a sanitized excerpt in the evidence pack, along with the selected model and reasoning effort, work performed, tool installations, and verification. Update the latest-task summary here to point to that entry. Keep raw traces local.

New chats should start with [handover.md](handover.md). Latest task: evidence ledger with `gpt-6.2-sol`, medium effort. See the [ledger update](CODEX_EVIDENCE_PACK.md#evidence-ledger-update).

## Commits and Pull Requests

Start every new commit with `<stage>: <summary>` and end its message with a `Codex: <model> <effort>` line. For example, start with `understand: problem and competitors` and end with `Codex: gpt-6.1-terra medium`. Preserve existing Git history.

In each pull request, summarize what changed and why, and link a related issue when one exists. Include screenshots for visible changes when they help reviewers assess the result. Update setup or usage documentation when a change affects how contributors work with the project.
