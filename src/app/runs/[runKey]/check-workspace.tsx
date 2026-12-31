"use client";

import { useEffect, useState, type ReactNode } from "react";
import { checkHeading, checkStages, durationLabel, failureReason, firstFailure, lineRange, setupLog } from "../../../lib/check-display";
import { repositoryName } from "../../../lib/presentation";
import { recordedVerifiedFix } from "../../../lib/report-evidence";
import type { RunProgress } from "../../../lib/types";
import { SetupLog } from "../../setup-log";
import { CheckStepEvidence } from "./check-step-evidence";
import "./check-workspace.css";

function jumpToLog(id: string, focus = false) {
  const target = document.getElementById(`log-${id}`);
  const panel = target?.closest(".setup-log-output");
  if (target && panel) {
    panel.scrollTop += target.getBoundingClientRect().top - panel.getBoundingClientRect().top - 8;
    if (focus) target.focus({ preventScroll: true });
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
  const [picked, setPicked] = useState<string | null>(null);
  useEffect(() => {
    if (sample || stopped || phase === "COMPLETE" || !createdAt) return;
    const startedAt = Date.parse(createdAt);
    const timer = window.setInterval(() => setLiveElapsed(Date.now() - startedAt), 1000);
    return () => window.clearInterval(timer);
  }, [createdAt, phase, sample, stopped]);
  const active = !stopped && phase !== "COMPLETE";
  const elapsed = phase === "COMPLETE" ? progress.elapsedMs : liveElapsed;
  const failureRun = firstFailure(verification) ? verification : baseline;
  const failed = firstFailure(failureRun);
  const verified = phase === "COMPLETE" && progress.verdict === "VERIFIED_FIX" ? recordedVerifiedFix(progress) : null;
  const title = finishedLabel ?? checkHeading(progress, stopped);
  const repository = repositoryName(progress.repositoryUrl);
  const replayLabel = realReplay ? "Replay of a real check" : sample ? "Sample replay" : active ? "Keep this page open while the check runs" : null;
  const elapsedLabel = elapsed != null && Number.isFinite(elapsed) && elapsed >= 0 ? durationLabel(elapsed) : null;
  const stages = checkStages(progress, stopped);
  const automatic = stages.find(({ status }) => status === "Running")
    ?? stages.find(({ id, status }) => id === "report" && status === "Done")
    ?? stages.findLast(({ status }) => status === "Failed")
    ?? stages[0];
  const available = stages.filter(({ status }) => status !== "Waiting");
  const manual = available.find(({ id }) => id === picked);
  const current = manual ?? automatic;
  const currentIndex = available.indexOf(current);
  const previous = available[currentIndex - 1]?.id;
  const next = available[currentIndex + 1]?.id;
  const entries = setupLog(progress, stages);

  function pickStage(id: string) {
    setPicked(id);
    jumpToLog(id);
  }

  useEffect(() => {
    function onArrow(event: KeyboardEvent) {
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      const target = event.target;
      if (target instanceof HTMLElement && (target.isContentEditable || target.closest("input, textarea, select"))) return;
      const step = event.key === "ArrowLeft" ? previous : event.key === "ArrowRight" ? next : undefined;
      if (!step) return;
      event.preventDefault();
      pickStage(step);
    }
    window.addEventListener("keydown", onArrow);
    return () => window.removeEventListener("keydown", onArrow);
  }, [previous, next]);

  return (
    <div className="setup-page check-workspace">
      <header className="check-heading">
        <div>
          <p className="check-repository">
            <span className="check-repository-name" title={repository}>{repository}</span>
            {replayLabel && <span>{replayLabel}</span>}
            {elapsedLabel && <span>{elapsedLabel}</span>}
          </p>
          <h1><span role="status">{title}</span></h1>
        </div>
        {action && <div className="check-heading-actions">{action}</div>}
      </header>
      <nav aria-label="Check steps">
        <ol className="check-track" role="list">
          {stages.map(({ id, name, status }, index) => (
            <li key={id}>
              {index > 0 && <span className="check-track-arrow" aria-hidden="true">→</span>}
              <button type="button" data-status={status}
                className={current.id === id ? "tone-fix" : status === "Done" ? "tone-proved" : status === "Failed" ? "tone-broken" : status === "Waiting" ? "tone-waiting" : "tone-running"}
                aria-current={current.id === id ? "step" : undefined}
                disabled={status === "Waiting"} onClick={() => pickStage(id)}>
                <strong>{name}</strong><span>{status}</span>
              </button>
            </li>
          ))}
        </ol>
      </nav>
      {notice}
      {failed && failureRun && (!verified || current.id === "sandbox-1" || current.id === "ai-fix") && (
        <p className="check-banner check-banner-fail">
          <strong>README {failed.readmeLines[0] === failed.readmeLines[1] ? "line" : "lines"} {lineRange(failed.readmeLines)} failed.</strong>{" "}
          {failureReason(failed, failureRun, progress.output, progress.diagnosis, phase === "DIAGNOSING")}
        </p>
      )}
      <div className="check-panels setup-card">
        <section className="check-plan" aria-labelledby="setup-plan-title">
          <header className="setup-panel-heading">
            <h2 id="setup-plan-title" aria-live="polite">{current.name}</h2>
            <div className="check-walk-controls">
              <button type="button" aria-keyshortcuts="ArrowLeft" disabled={!previous} onClick={() => previous && pickStage(previous)}>Previous step</button>
              <button type="button" aria-keyshortcuts="ArrowRight" disabled={!next} onClick={() => next && pickStage(next)}>Next step</button>
              {active && manual && <button type="button" onClick={() => setPicked(null)}>Follow check</button>}
            </div>
          </header>
          <CheckStepEvidence key={current.id} stage={current} progress={progress} sample={sample} active={active}
            verified={verified} onLog={(id) => jumpToLog(id, true)} />
        </section>
        <SetupLog entries={entries} live active={active} autoFollow={!manual} stageId={current.id} />
      </div>
    </div>
  );
}
