"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { playbackLength, sampleProgress } from "../../../lib/playback";
import { recordedVerifiedFix } from "../../../lib/report-evidence";
import type { Report } from "../../../lib/types";
import { CheckWorkspace } from "./check-workspace";

export function LiveRun({ report }: { report: Report }) {
  const [frame, setFrame] = useState(0);
  const [cancelled, setCancelled] = useState(false);
  const baselineSteps = playbackLength({ ...report, verification: null });
  const hasDiagnosis = Boolean(report.diagnosis && report.verification);
  const diagnosisFrame = hasDiagnosis && frame === baselineSteps + 1;
  const completed = Math.max(0, frame - 1 - Number(hasDiagnosis && frame > baselineSteps + 1));
  let progress = sampleProgress(report, completed, cancelled);
  if (frame === 0 && !cancelled) {
    progress = {
      ...progress,
      phase: "PREPARING",
      baseline: progress.baseline && {
        ...progress.baseline,
        status: "QUEUED",
        startedAt: null,
        steps: progress.baseline.steps.map((step) => ({ ...step, status: "PENDING" })),
      },
      verification: null,
      verdict: null,
      reportUrl: null,
    };
  } else if (diagnosisFrame) {
    progress = { ...progress, phase: "DIAGNOSING", verification: null, diagnosis: null, readmeDiff: null };
  }
  const active = !cancelled && progress.phase !== "COMPLETE";

  useEffect(() => {
    if (!active) return;
    const timer = window.setTimeout(() => setFrame((previous) => previous + 1), diagnosisFrame ? 2100 : 1500);
    return () => window.clearTimeout(timer);
  }, [active, diagnosisFrame, frame]);

  return (
    <CheckWorkspace
      progress={progress}
      sample
      stopped={cancelled}
      finishedLabel={progress.phase === "COMPLETE" ? report.verdict === "VERIFIED_FIX" && recordedVerifiedFix(report) ? "Fixed and tested" : "Replay complete" : undefined}
      action={active
        ? <button className="button secondary" type="button" onClick={() => setCancelled(true)}>Stop check</button>
        : cancelled
          ? <button className="button secondary" type="button" onClick={() => { setFrame(0); setCancelled(false); }}>Restart replay</button>
          : progress.reportUrl && <Link className="button primary" href={progress.reportUrl}>See the result</Link>}
    />
  );
}
