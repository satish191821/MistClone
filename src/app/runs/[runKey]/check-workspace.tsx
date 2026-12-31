"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";
import { checkHeading, checkStages, durationLabel, failureReason, firstFailure, firstStepError, lineRange, setupLog, stepText } from "../../../lib/check-display";
import { repositoryName } from "../../../lib/presentation";
import { recordedVerifiedFix } from "../../../lib/report-evidence";
import { checkTabLabel } from "../../../lib/reproduce-setup";
import type { RunProgress } from "../../../lib/types";
import { BrandLoader } from "../../brand-loader";
import { SetupLog } from "../../setup-log";
import { SetupSelection } from "../../setup-selection";
import { Command } from "../../command-text";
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

export function CheckWorkspace({ progress, sample = false, realReplay = false, stopped = false, paused = false, onInspect, finishedLabel, action, notice }: {
  progress: RunProgress;
  sample?: boolean;
  realReplay?: boolean;
  stopped?: boolean;
  paused?: boolean;
  onInspect?: () => void;
  finishedLabel?: string;
  action?: ReactNode;
  notice?: ReactNode;
}) {
  const { baseline, verification, phase, createdAt } = progress;
  const [liveElapsed, setLiveElapsed] = useState<number | null>(null);
  const [picked, setPicked] = useState<string | null>(null);
  const tabTitle = checkTabLabel(progress, stopped) + " · MistClone";
  useEffect(() => {
    const previous = document.title;
    document.title = tabTitle;
    return () => {
      if (document.title === tabTitle) document.title = previous;
    };
  }, [tabTitle]);
  useEffect(() => {
    if (sample || stopped || phase === "COMPLETE" || !createdAt) return;
    const startedAt = Date.parse(createdAt);
    const timer = window.setInterval(() => setLiveElapsed(Date.now() - startedAt), 1000);
    return () => window.clearInterval(timer);
  }, [createdAt, phase, sample, stopped]);
  const active = !stopped && !paused && phase !== "COMPLETE";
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
  const error = failed && failureRun
    ? firstStepError(entries.find(({ id }) => id === `${failureRun.attempt}-${failed.position}-output`)?.text)
    : undefined;
  const reason = failed && failureRun
    ? failureReason(failed, failureRun, progress.output, failureRun === baseline ? progress.diagnosis : null, phase === "DIAGNOSING")
    : null;

  const pickStage = useCallback((id: string) => {
    onInspect?.();
    setPicked(id);
    jumpToLog(id);
  }, [onInspect]);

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
  }, [pickStage, previous, next]);

  return (
    <div className="setup-page check-workspace">
      <header className="check-heading">
        <div>
          <p className="check-repository">
            <span className="check-repository-name" title={repository}>{repository}</span>
            {replayLabel && <span>{replayLabel}</span>}
            {elapsedLabel && <span>{elapsedLabel}</span>}
          </p>
          <h1>{active && phase === "PREPARING" ? <span role="status"><BrandLoader label={progress.preparingSandbox ? "Starting a clean computer…" : "Reading the README…"} /></span> : active && phase === "DIAGNOSING" ? <span role="status"><BrandLoader label="Looking for the reason…" /></span> : <span role="status">{title}</span>}</h1>
        </div>
        {action && <div className="check-heading-actions">{action}</div>}
      </header>
      {(verified || failed) && (
        <section className={`check-outcome ${verified ? "tone-proved" : "tone-broken"}`} aria-live="polite" aria-atomic="true">
          <span className="check-outcome-icon" aria-hidden="true">{verified ? "✓" : "!"}</span>
          <div className="check-outcome-copy">
            {verified ? (
              <>
                <strong>Verified fix</strong>
                <p>{verified.kind === "insert" ? <>Added <Command command={verified.added} change="added" /> before README line {verified.line}.</> : <>Changed README line {verified.line} to <Command command={verified.added} change="added" />.</>} Every required step passed in a fresh sandbox.</p>
              </>
            ) : failed && (
              <>
                <strong>README {failed.readmeLines[0] === failed.readmeLines[1] ? "line" : "lines"} {lineRange(failed.readmeLines)} failed</strong>
                {failed.command ? <Command command={failed.command} /> : <p>{stepText(failed)}</p>}
                {error && <pre className="terminal-output">{error}</pre>}
                {reason && reason !== error && <p>{reason}</p>}
              </>
            )}
          </div>
        </section>
      )}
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
      {progress.setupSelection && <SetupSelection selection={progress.setupSelection} passed={progress.verdict === "PASSED"} collapsed />}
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
            verified={verified} onLog={(id) => { onInspect?.(); jumpToLog(id, true); }} />
        </section>
        <SetupLog entries={entries} live active={active} paused={paused} autoFollow={!manual} stageId={current.id} onInspect={onInspect} />
      </div>
    </div>
  );
}
