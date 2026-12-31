"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { playbackLength, sampleProgress } from "../../../lib/playback";
import { recordedVerifiedFix } from "../../../lib/report-evidence";
import type { Report } from "../../../lib/types";
import { CheckWorkspace } from "./check-workspace";

export function LiveRun({ report, realReplay, quick = false }: { report: Report; realReplay: boolean; quick?: boolean }) {
  const router = useRouter();
  const [frame, setFrame] = useState(0);
  const [cancelled, setCancelled] = useState(false);
  const [replay, setReplay] = useState(0);
  const [paused, setPaused] = useState(false);
  const interrupted = useRef(false);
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
  const complete = progress.phase === "COMPLETE";
  const active = !cancelled && !paused && !complete;
  const resultUrl = `/reports/${report.slug}`;
  const frameDelay = quick ? 5000 / (playbackLength(report) + 2 + Number(hasDiagnosis)) : diagnosisFrame ? 2100 : 1500;
  function playAgain() {
    setFrame(0);
    setCancelled(false);
    setReplay((version) => version + 1);
  }

  function pausePreview() {
    interrupted.current = true;
    setPaused(true);
  }

  useEffect(() => {
    if (paused || cancelled) return;
    if (quick && window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      router.replace(resultUrl);
      return;
    }
    if (!active && !quick) return;
    const timer = window.setTimeout(() => {
      if (interrupted.current) return;
      if (complete) router.replace(resultUrl);
      else setFrame((previous) => previous + 1);
    }, complete ? 1000 : frameDelay);
    return () => window.clearTimeout(timer);
  }, [active, cancelled, complete, frame, frameDelay, paused, quick, resultUrl, router]);

  return (
    <CheckWorkspace
      key={replay}
      progress={progress}
      sample
      realReplay={realReplay}
      stopped={cancelled}
      paused={paused}
      onInspect={quick ? pausePreview : undefined}
      finishedLabel={complete ? report.verdict === "VERIFIED_FIX" && recordedVerifiedFix(report) ? "Fixed and tested" : "Replay complete" : undefined}
      action={quick
        ? <Link className="button primary" href={resultUrl} replace onClick={pausePreview}>Skip to result</Link>
        : active
        ? <button className="button secondary" type="button" onClick={() => setCancelled(true)}>Stop check</button>
        : cancelled
          ? <button className="button secondary" type="button" onClick={playAgain}>Play again</button>
          : <><button className="button secondary" type="button" onClick={playAgain}>Play again</button>{progress.reportUrl && <Link className="button primary" href={progress.reportUrl}>See the result</Link>}</>}
    />
  );
}
