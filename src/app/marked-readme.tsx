"use client";

import { useEffect, useRef, useState } from "react";
import { repositoryName, statusLabel } from "../lib/presentation";
import type { Report, Step } from "../lib/types";
import { CommandText } from "./command-text";
import { VerdictMark } from "./evidence";
import { ExampleReportLink } from "./example-report-link";

function Mark({ step, className, fixed = false }: { step: Step; className: string; fixed?: boolean }) {
  const symbols: Partial<Record<Step["status"], string>> = { PASSED: "✓", FAILED: "×", UNRUN: "–" };
  const sign = symbols[step.status];

  return (
    <span className={`margin-mark ${step.status.toLowerCase()} ${fixed ? "fixed" : ""} ${className}`}>
      {sign && <span className="mark-symbol" aria-hidden="true">{sign}</span>}
      <span className={sign ? "mark-label" : undefined}>{statusLabel(step.status)}</span>
    </span>
  );
}

export function MarkedReadme({ report }: { report: Report }) {
  const [replay, setReplay] = useState(0);
  const [paused, setPaused] = useState(false);
  const [visible, setVisible] = useState(false);
  const [stopped, setStopped] = useState(false);
  const [finished, setFinished] = useState(false);
  const figureRef = useRef<HTMLElement>(null);
  const { baseline, verification } = report;

  useEffect(() => {
    const figure = figureRef.current;
    if (!figure || !("IntersectionObserver" in window)) {
      setVisible(true);
      return;
    }

    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting), { threshold: 0.15 });
    observer.observe(figure);
    return () => observer.disconnect();
  }, [replay]);

  useEffect(() => {
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (motion.matches) return;
    const onChange = () => { if (motion.matches) setStopped(true); };
    motion.addEventListener("change", onChange);
    return () => motion.removeEventListener("change", onChange);
  }, []);

  useEffect(() => {
    if (paused || !visible || stopped || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const timer = window.setTimeout(() => setReplay((current) => current + 1), 7_575);
    return () => window.clearTimeout(timer);
  }, [paused, replay, stopped, visible]);

  if (!baseline || !verification) return null;

  const headings = ["Install dependencies", "Build the project", "Start the server"];

  return (
    <figure
      ref={figureRef}
      key={replay}
      className="marked-readme"
      aria-labelledby="sheet-title"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onClick={() => { setStopped(true); setFinished(true); }}
      data-paused={paused || !visible || stopped ? "true" : undefined}
      data-finished={finished ? "true" : undefined}
    >
      <figcaption className="sheet-top">
        <span className="file-icon" aria-hidden="true">≡</span>
        <div><strong id="sheet-title">README.md</strong><span className="sheet-repo">{repositoryName(report.repositoryUrl)}</span></div>
        <span className="sheet-label">Sample setup</span>
      </figcaption>
      <table className="sheet-lines" aria-label="Sample README excerpt with results for both runs">
        <colgroup><col className="line-col" /><col /><col className="mark-col" /><col className="mark-col" /></colgroup>
        <thead><tr><th scope="col">Line</th><th scope="col">Setup</th><th scope="col">First try</th><th scope="col">Second try</th></tr></thead>
        {baseline.steps.map((step, index) => {
          const [line, endLine] = step.readmeLines;
          const replay = verification.steps.find(({ position }) => position === step.position);
          const failure = step.position === baseline.firstFailurePosition;
          const revised = replay?.command && replay.command !== step.command;

          return (
            <tbody className={`sheet-group sheet-step-${index + 1}`} key={step.position}>
              <tr className="sheet-section"><td /><td><span aria-hidden="true">## </span>{headings[index]}</td><td /><td /></tr>
              <tr className={`sheet-outcome-row sheet-baseline-check ${failure ? "sheet-failure" : ""}`}>
                <th scope="row">{line === endLine ? line : `${line}–${endLine}`}</th>
                <td className="sheet-command"><code><span className={failure ? "broken-command" : undefined}><CommandText command={step.command} /></span></code></td>
                <td><Mark step={step} className="baseline-mark" /></td>
                {!revised && <td>{replay && <Mark step={replay} className="replay-mark" />}</td>}
                {revised && <td />}
              </tr>
              {revised && (
                <tr className="sheet-revision">
                  <th scope="row">{replay.readmeLines[0]}</th>
                  <td><code><mark><span aria-hidden="true">+ </span><CommandText command={replay.command} /></mark></code></td>
                  <td />
                  <td><Mark step={replay} className="replay-mark" fixed /></td>
                </tr>
              )}
              {failure && step.message && <tr className="sheet-diagnosis"><td /><td colSpan={3}>{step.message}</td></tr>}
            </tbody>
          );
        })}
      </table>
      <div className="sheet-bottom">
        <VerdictMark verdict={report.verdict} />
        <ExampleReportLink slug={report.slug}>Inspect report <span aria-hidden="true">→</span></ExampleReportLink>
      </div>
    </figure>
  );
}
