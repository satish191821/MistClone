"use client";

import { useEffect, useState, type ReactNode } from "react";
import { checkHeading, checkStages, durationLabel, lineRange, setupLog } from "../../../lib/check-display";
import { checkMessage, repositoryName } from "../../../lib/presentation";
import { recordedVerifiedFix } from "../../../lib/report-evidence";
import type { RunProgress } from "../../../lib/types";
import { SetupLog } from "../../setup-log";
import { SetupProof } from "../../setup-proof";
import "./check-workspace.css";

function jumpToLog(id: string) {
  const target = document.getElementById(`log-${id}`);
  if (target) {
    target.scrollIntoView({ block: "nearest" });
    target.focus({ preventScroll: true });
  }
}

export function CheckWorkspace({ progress, sample = false, realReplay = false, stopped = false, finishedLabel, action, notice }: {
  progress: RunProgress;
  sample?: boolean;
  realReplay?: boolean;
  stopped?: boolean;
  finishedLabel?: string;
  action?: ReactNode;
  notice?: ReactNode;
}) {
  const { baseline, verification, phase, createdAt } = progress;
  const [liveElapsed, setLiveElapsed] = useState<number | null>(null);
  useEffect(() => {
    if (sample || stopped || phase === "COMPLETE" || !createdAt) return;
    const startedAt = Date.parse(createdAt);
    const timer = window.setInterval(() => setLiveElapsed(Date.now() - startedAt), 1000);
    return () => window.clearInterval(timer);
  }, [createdAt, phase, sample, stopped]);
  const active = !stopped && phase !== "COMPLETE";
  const elapsed = phase === "COMPLETE" ? progress.elapsedMs : liveElapsed;
  const steps = baseline?.steps ?? [];
  const failed = steps.find(({ position }) => position === baseline?.firstFailurePosition);
  const verified = phase === "COMPLETE" && progress.verdict === "VERIFIED_FIX" && recordedVerifiedFix(progress);
  const planStart = steps[0]?.readmeLines[0];
  const planEnd = steps.at(-1)?.readmeLines[1];
  const title = finishedLabel ?? checkHeading(progress, stopped);
  const stages = checkStages(progress, stopped);
  const current = stages.find(({ status }) => status === "Running")
    ?? stages.find(({ id, status }) => id === "report" && status === "Done")
    ?? stages.findLast(({ status }) => status === "Failed");
  const entries = setupLog(progress, stages);

  return (
    <div className="setup-page check-workspace">
      <header className="check-heading">
        <div>
          <p>{repositoryName(progress.repositoryUrl)}{realReplay ? " · Replay of a real check" : sample ? " · Sample replay" : active && " · Keep this page open while the check runs"}{elapsed != null && Number.isFinite(elapsed) && elapsed >= 0 && ` · ${durationLabel(elapsed)}`}</p>
          <h1><span role="status">{title}</span></h1>
        </div>
        {action}
      </header>
      <nav aria-label="Check steps">
        <ol className="check-track" role="list">
          {stages.map(({ id, name, status }) => (
            <li key={id}>
              <button type="button" data-status={status} aria-current={current?.id === id ? "step" : undefined}
                disabled={status === "Waiting"} onClick={() => jumpToLog(id)}>
                <strong>{name}</strong><span>{status}</span>
              </button>
            </li>
          ))}
        </ol>
        {current && <p className="check-stage-detail" role="status">{current.detail}</p>}
      </nav>
      {notice}
      {verified ? (
        <p className="check-banner check-banner-pass"><strong>Fix tested.</strong> One {verified.kind === "insert" ? "added" : "changed"} line, and all {verification?.steps.length} steps passed from the start.</p>
      ) : failed?.status === "FAILED" && (
        <p className="check-banner check-banner-fail">
          <strong>Problem found on README line {lineRange(failed.readmeLines)}.</strong>{" "}
          {checkMessage(failed.message)}
        </p>
      )}
      <div className="check-panels setup-card">
        <section className="check-plan" aria-labelledby="setup-plan-title">
          <header className="setup-panel-heading">
            <h2 id="setup-plan-title">{verified ? verified.file : sample ? "README.md" : "README"}</h2>
            {planStart !== undefined && <span>{planStart === planEnd ? `Line ${planStart}` : `Lines ${planStart} to ${planEnd}`}</span>}
          </header>
          <SetupProof baseline={baseline} verification={verification} waiting={active} onStep={jumpToLog} />
          {phase === "DIAGNOSING" && <p className="setup-empty">Looking for a fix{failed ? ` for line ${lineRange(failed.readmeLines)}` : ""}…</p>}
          {verified && <p className="check-proof-label">✓ Verified fix</p>}
        </section>
        <SetupLog entries={entries} live active={active} />
      </div>
    </div>
  );
}
