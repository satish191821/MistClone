"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Attempt, Runtime } from "../../evidence";
import { playbackLength, sampleProgress } from "../../../lib/playback";
import { repositoryName, verdictLabels } from "../../../lib/presentation";
import type { Report } from "../../../lib/types";

export function LiveRun({ report }: { report: Report }) {
  const [completed, setCompleted] = useState(0);
  const [cancelled, setCancelled] = useState(false);
  const progress = sampleProgress(report, completed, cancelled);
  const active = !cancelled && progress.phase !== "COMPLETE";
  const total = playbackLength(report);
  const status = cancelled ? "Cancelled" : active
    ? progress.phase === "VERIFICATION" ? "Running verification" : "Running baseline"
    : verdictLabels[report.verdict];

  useEffect(() => {
    if (!active) return;
    const timer = window.setTimeout(() => setCompleted(completed + 1), 1050);
    return () => window.clearTimeout(timer);
  }, [active, completed]);

  return (
    <>
      <header className="detail-heading">
        <p className="eyebrow">SAMPLE RUN</p>
        <h1>{repositoryName(progress.repositoryUrl)}</h1>
        <p className="commit-line">Pinned commit <code>{progress.commitSha ?? "Unavailable"}</code></p>
      </header>
      <div className="run-summary">
        <div>
          <strong role="status">{status}</strong>
          <p>{completed} of {total} sample steps replayed</p>
        </div>
        {active && <button className="button secondary" type="button" onClick={() => setCancelled(true)}>Cancel replay</button>}
        {cancelled && <button className="button secondary" type="button" onClick={() => {
          setCompleted(0);
          setCancelled(false);
        }}>Restart replay</button>}
        {progress.reportUrl && <Link className="button primary" href={progress.reportUrl}>View report <span aria-hidden="true">→</span></Link>}
      </div>
      {progress.baseline && <Runtime profile={progress.baseline.profile} />}
      <div className="attempts">
        {progress.baseline && <Attempt run={progress.baseline} output={progress.output} />}
        {progress.verification && <Attempt run={progress.verification} output={progress.output} />}
      </div>
    </>
  );
}
