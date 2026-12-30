"use client";

import { useEffect, useState, type ReactNode } from "react";
import { checkHeading, durationLabel, lineRange, setupLog } from "../../../lib/check-display";
import { checkMessage, repositoryName } from "../../../lib/presentation";
import { recordedVerifiedFix } from "../../../lib/report-evidence";
import type { RunProgress, Step } from "../../../lib/types";
import { SetupLog } from "../../setup-log";
import { SetupProof } from "../../setup-proof";
import "./check-workspace.css";

function trackTone(status?: Step["status"]) {
  if (status === "PASSED") return "pass";
  if (status === "STARTING" || status === "RUNNING") return "active";
  if (status && ["FAILED", "BLOCKED", "TIMED_OUT", "INCOMPLETE"].includes(status)) return "fail";
}

export function CheckWorkspace({ progress, sample = false, stopped = false, finishedLabel, action, notice }: {
  progress: RunProgress;
  sample?: boolean;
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
  const showSecond = phase === "DIAGNOSING" || Boolean(verification);
  const planStart = steps[0]?.readmeLines[0];
  const planEnd = steps.at(-1)?.readmeLines[1];
  const title = finishedLabel ?? checkHeading(progress, stopped);
  const entries = setupLog(progress);

  return (
    <div className="setup-page check-workspace">
      <header className="check-heading">
        <div>
          <p>{repositoryName(progress.repositoryUrl)}{sample ? " · Sample replay" : active && " · Keep this page open while the check runs"}{elapsed != null && Number.isFinite(elapsed) && elapsed >= 0 && ` · ${durationLabel(elapsed)}`}</p>
          <h1><span role="status">{title}</span></h1>
        </div>
        {action}
      </header>
      <div className="check-track" aria-hidden="true">
        {steps.map((step) => <span key={step.position} data-tone={trackTone(step.status)} />)}
        {showSecond && <span data-tone={phase === "DIAGNOSING" ? "active" : verification ? "fix" : undefined} />}
        {verification?.steps.map((step) => <span key={`second-${step.position}`} data-tone={trackTone(step.status)} />)}
        {!steps.length && <span data-tone={phase === "PREPARING" ? "active" : undefined} />}
      </div>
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
          <SetupProof baseline={baseline} verification={verification} waiting={active} onStep={(id) => {
            const target = document.getElementById(`log-${id}`);
            if (target) {
              target.scrollIntoView({ block: "nearest" });
              target.focus({ preventScroll: true });
            }
          }} />
          {phase === "DIAGNOSING" && <p className="setup-empty">Looking for a fix{failed ? ` for line ${lineRange(failed.readmeLines)}` : ""}…</p>}
          {verified && <p className="check-proof-label">✓ Verified fix</p>}
        </section>
        <SetupLog entries={entries} live active={active} />
      </div>
    </div>
  );
}
