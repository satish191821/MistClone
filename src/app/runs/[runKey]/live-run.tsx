"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { playbackLength, sampleProgress } from "../../../lib/playback";
import { recordedVerifiedFix } from "../../../lib/report-evidence";
import type { Report } from "../../../lib/types";
import { CheckWorkspace } from "./check-workspace";

export function LiveRun({ report, realReplay }: { report: Report; realReplay: boolean }) {
  const [frame, setFrame] = useState(0);
  const [cancelled, setCancelled] = useState(false);
  const [replay, setReplay] = useState(0);
  const baselineSteps = playbackLength({ ...report, verification: null });
  const hasDiagnosis = Boolean(report.diagnosis && report.verification);
  const diagnosisFrame = hasDiagnosis && frame === baselineSteps + 2;
  const completed = Math.max(0, frame - 2 - Number(hasDiagnosis && frame > baselineSteps + 2));
  let progress = sampleProgress(report, completed, cancelled);
  if (frame < 2) {
    progress = {
      ...progress,
      phase: "PREPARING",
      commitSha: frame === 0 ? null : progress.commitSha,
      baseline: null,
      verification: null,
      verdict: null,
      reportUrl: null,
    };
  } else if (diagnosisFrame) {
    progress = { ...progress, phase: "DIAGNOSING", verification: null, diagnosis: null, diagnosisModel: null, diagnosisStarted: false, readmeDiff: null, modelUsage: undefined };
  }
  const active = !cancelled && progress.phase !== "COMPLETE";
  function playAgain() {
    setFrame(0);
    setCancelled(false);
    setReplay((version) => version + 1);
  }

  useEffect(() => {
    if (!active) return;
    const timer = window.setTimeout(() => setFrame((previous) => previous + 1), diagnosisFrame ? 2100 : 1500);
    return () => window.clearTimeout(timer);
  }, [active, diagnosisFrame, frame]);

  return (
    <CheckWorkspace
      key={replay}
      progress={progress}
      sample
      realReplay={realReplay}
      stopped={cancelled}
      finishedLabel={progress.phase === "COMPLETE" ? report.verdict === "VERIFIED_FIX" && recordedVerifiedFix(report) ? "Fixed and tested" : "Replay complete" : undefined}
      action={active
        ? <button className="button secondary" type="button" onClick={() => setCancelled(true)}>Stop check</button>
        : cancelled
          ? <button className="button secondary" type="button" onClick={playAgain}>Play again</button>
          : <><button className="button secondary" type="button" onClick={playAgain}>Play again</button>{progress.reportUrl && <Link className="button primary" href={progress.reportUrl}>See the result</Link>}</>}
    />
  );
}
