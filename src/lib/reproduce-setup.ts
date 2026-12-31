import { setupLog } from "./check-display";
import { normalizeRepositoryUrl } from "./presentation";
import { recordedPass, recordedVerifiedFix } from "./report-evidence";
import type { Report, RunProgress } from "./types";

export function reproducibleSetup(report: Report) {
  const { baseline, verification, verdict, commitSha } = report;
  const run = verdict === "VERIFIED_FIX" && recordedVerifiedFix(report) ? verification
    : verdict === "PASSED" && baseline?.attempt === "BASELINE" && recordedPass(baseline) ? baseline : null;
  const repository = normalizeRepositoryUrl(report.repositoryUrl);
  if (!run || !repository || !commitSha || !/^[a-f0-9]{40}$/.test(commitSha)
      || run.commitSha !== commitSha || run.steps.some(({ command }) => !command?.trim())) return null;

  const folder = repository.slice(repository.lastIndexOf("/") + 1);
  const checkout = ["git clone -- " + repository + ".git", "cd -- ./" + folder, "git checkout --detach " + commitSha];
  const log = setupLog({ baseline: run.attempt === "BASELINE" ? run : null,
    verification: run.attempt === "VERIFICATION" ? run : null, output: report.output });
  const steps = run.steps.map((step) => {
    const saved = log.find(({ id }) => id === run.attempt + "-" + step.position + "-output")?.text;
    const output = saved?.split(/\r?\n/).find((line) => line.trim() && line.length <= 140);
    return { ...step, output };
  });
  return { checkout, steps, profile: run.profile, commands: [...checkout, ...steps.map(({ command }) => command)].join("\n") };
}

export function checkTabLabel(progress: RunProgress, stopped = false) {
  if (stopped) return "Check stopped";
  switch (progress.phase) {
    case "PREPARING": return "Getting ready";
    case "BASELINE": return "Sandbox 1";
    case "DIAGNOSING": return "Finding a fix";
    case "VERIFICATION": return "Sandbox 2";
    case "COMPLETE":
      if (progress.verdict === "VERIFIED_FIX" && recordedVerifiedFix(progress)) return "✓ Fixed and tested";
      if (progress.verdict === "PASSED" && recordedPass(progress.baseline)) return "✓ Setup passed";
      return progress.verdict === "NOT_SUPPORTED" ? "✗ Setup not supported" : "✗ Not fixed";
  }
}
