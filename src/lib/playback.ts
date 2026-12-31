import type { Report, Run, RunProgress } from "./types";

function playableSteps(run: Run | null) {
  return run?.steps.filter((step) => step.status !== "UNRUN") ?? [];
}

export function playbackLength(report: Report) {
  return playableSteps(report.baseline).length + playableSteps(report.verification).length;
}

export function sampleElapsedMs(report: Report) {
  const startedAt = report.baseline?.startedAt;
  const finishedAt = (report.verification ?? report.baseline)?.finishedAt;
  if (!startedAt || !finishedAt) return null;
  const elapsed = Date.parse(finishedAt) - Date.parse(startedAt);
  return Number.isFinite(elapsed) && elapsed >= 0 ? elapsed : null;
}

function revealRun(run: Run | null, completed: number, cancelled: boolean): Run | null {
  if (!run) return null;
  const sequence = playableSteps(run);
  if (completed >= sequence.length) return run;

  const current = sequence[completed].position;
  return {
    ...run,
    status: cancelled ? "CANCELLED" : "RUNNING",
    firstFailurePosition: null,
    finishedAt: null,
    steps: run.steps.map((step) =>
      step.position < current ? step : {
        ...step,
        status: step.position === current
          ? cancelled ? "INCOMPLETE" : "RUNNING"
          : cancelled ? "UNRUN" : "PENDING",
        startedAt: null,
        finishedAt: null,
        exitCode: null,
        httpStatus: null,
        message: null,
        outputTruncated: false,
      },
    ),
  };
}

export function sampleProgress(report: Report, completed: number, cancelled = false): RunProgress {
  const baselineLength = playableSteps(report.baseline).length;
  const baseline = revealRun(report.baseline, completed, cancelled);
  const verification = completed >= baselineLength
    ? revealRun(report.verification, completed - baselineLength, cancelled)
    : null;
  const revealedSteps = {
    BASELINE: playableSteps(report.baseline).slice(0, completed),
    VERIFICATION: playableSteps(report.verification).slice(0, Math.max(0, completed - baselineLength)),
  };
  const output = report.output.filter((chunk) =>
    revealedSteps[chunk.attempt].some((step) => step.position === chunk.stepPosition),
  );
  const complete = completed >= playbackLength(report);
  const baselineComplete = completed >= baselineLength;

  return {
    phase: complete ? "COMPLETE" : verification ? "VERIFICATION" : "BASELINE",
    repositoryUrl: report.repositoryUrl,
    commitSha: report.commitSha,
    baseline,
    verification,
    output,
    nextCursor: output.at(-1)?.cursor ?? 0,
    reportUrl: complete ? `/reports/${report.slug}` : null,
    diagnosis: baselineComplete ? report.diagnosis : null,
    diagnosisStarted: baselineComplete && report.diagnosisStarted,
    certainty: baselineComplete ? report.certainty : null,
    diagnosisModel: baselineComplete ? report.diagnosisModel : null,
    readmeDiff: baselineComplete ? report.readmeDiff : null,
    message: complete ? report.message : null,
    verdict: complete ? report.verdict : null,
    modelUsage: report.modelUsage?.filter(({ model }) => model === "gpt-6-luna" || baselineComplete),
    ...(report.setupSelection && { setupSelection: report.setupSelection }),
    modelUsageIncomplete: complete ? report.modelUsageIncomplete : undefined,
    elapsedMs: complete ? report.elapsedMs ?? sampleElapsedMs(report) : null,
  };
}
