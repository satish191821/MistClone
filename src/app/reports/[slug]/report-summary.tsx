import Link from "next/link";
import { attemptLabel, durationLabel, lineRange, setupLog } from "../../../lib/check-display";
import { sampleElapsedMs } from "../../../lib/playback";
import { checkMessage, repositoryName } from "../../../lib/presentation";
import { recordedPass, recordedVerifiedFix } from "../../../lib/report-evidence";
import type { Report, Run, Step } from "../../../lib/types";
import { CommandText } from "../../command-text";
import { CheckTimeline } from "../../check-timeline";
import { SetupLog } from "../../setup-log";
import { SetupProof } from "../../setup-proof";
import { VerifiedFix } from "./verified-fix";

function firstProblem(run: Run | null) {
  return run?.steps.find((step) => step.position === run.firstFailurePosition)
    ?? run?.steps.find(({ status }) => status === "FAILED" || status === "BLOCKED" || status === "TIMED_OUT" || status === "INCOMPLETE");
}

const problemResults: Partial<Record<Step["status"], string>> = {
  FAILED: "failed",
  BLOCKED: "was blocked",
  TIMED_OUT: "ran out of time",
  INCOMPLETE: "did not finish",
  SKIPPED: "was skipped",
  UNRUN: "was not reached",
};

function StepProblem({ step }: { step: Step }) {
  const [start, end] = step.readmeLines;
  const location = start === end ? `README line ${start}` : `README lines ${start}–${end}`;
  const message = checkMessage(step.message);
  const result = problemResults[step.status] ?? "has no recorded failure result";

  return (
    <>
      {step.command
        ? <>The command <code><CommandText command={step.command} /></code></>
        : step.kind === "HTTP_READINESS" ? "The check for a server response" : "The setup step"}
      {" "}{result} on {location}.{message && <> {message}</>}
    </>
  );
}

function FixNotProved({ report }: { report: Report }) {
  const problem = firstProblem(report.verification);

  return (
    <>
      {report.verification && (
        <p><strong>Second try.</strong> {problem ? <StepProblem step={problem} /> : "The saved result does not show every required step passing."}</p>
      )}
      {!report.verification && (
        <p>{report.readmeDiff ? "A README change was proposed, but there is no saved second try." : "A tested README change is unavailable."}</p>
      )}
      <p>
        <strong>What to try next.</strong>{" "}
        {problem ? <>Review the second try under <strong>Technical details</strong> and address that problem.</>
          : report.baseline?.status === "FAILED"
            ? report.diagnosis && report.certainty === "likely" && !report.readmeDiff
              ? <>Fix the code issue described above, then run the check again.</>
              : <>Review the first try under <strong>Technical details</strong> before changing the README.</>
            : <>Review the recorded reason, then <Link href="/">start a new check</Link> to try the setup again.</>}
      </p>
    </>
  );
}

export function ReportSummary({ report, sample, replay = false }: { report: Report; sample: boolean; replay?: boolean }) {
  const { baseline, verification, verdict } = report;
  const firstFailure = firstProblem(baseline);
  const message = checkMessage(report.message);
  const verified = verdict === "VERIFIED_FIX";
  const checkedFix = verified ? recordedVerifiedFix(report) : null;
  const firstTryPassed = verdict === "PASSED" && recordedPass(baseline);
  const showReportReason = message && message !== checkMessage(firstFailure?.message)
    && (verdict !== "UNVERIFIED" || message !== checkMessage(firstProblem(verification)?.message));

  const name = repositoryName(report.repositoryUrl);
  const title = checkedFix ? "Fixed and tested." : firstTryPassed ? "Works as written."
    : verified || verdict === "PASSED" ? "Evidence unavailable." : verdict === "NOT_SUPPORTED" ? "Setup not supported." : "Couldn’t prove a fix.";
  const emphasis = title.slice(title.lastIndexOf(" ") + 1);
  const elapsedMs = sample ? sampleElapsedMs(report) : report.elapsedMs;
  const entries = setupLog(report);
  const usage = report.modelUsage ?? [];
  const cost = usage.reduce((sum, entry) => sum + entry.costUsd, 0);
  const costLabel = usage.length || (report.modelUsage && !report.modelUsageIncomplete)
    ? `$${cost === 0 ? "0.00" : Number(cost.toPrecision(3)).toString()}${report.modelUsageIncomplete ? " (partial)" : ""}`
    : report.modelUsageIncomplete ? "Incomplete" : "Unavailable";
  const readmeSteps = baseline?.steps.filter((step) => step.command).map((step) => step.command!) ?? [];
  const missingBuild = report.slug === "a0d1cb45-20ef-47f5-bf10-71739addcdc5" && checkedFix?.added === "npm run build";

  return (
    <article className="setup-page report-page" aria-labelledby="result-title">
      <header className="result-heading">
        <p className="result-repository">{name}{sample && " · Sample report"}{replay && " · Saved check replay"}</p>
        <div className="result-headline">
          <h1 id="result-title">{title.slice(0, -emphasis.length)}<span>{emphasis}</span></h1>
          <div className="result-actions">
            {!sample && <Link className="button secondary" href={`/?repositoryUrl=${encodeURIComponent(report.repositoryUrl)}`}>Run again</Link>}
            {(sample || replay) && <Link className="button primary" href={`/runs/${report.slug}`}>Play again</Link>}
          </div>
        </div>
        <div className="result-intro">
          {checkedFix && firstFailure ? (
            <>
              <p><strong>What the README said.</strong> Run {readmeSteps.map((step, index) => <span key={`${index}-${step}`}>{index > 0 ? index === readmeSteps.length - 1 ? " and " : ", " : ""}<code><CommandText command={step} /></code></span>)}.</p>
              <p><strong>What broke.</strong> <code><CommandText command={firstFailure.command!} /></code> failed on README line {lineRange(firstFailure.readmeLines)}. {missingBuild ? "The README left out the build step, so the test could not find dist/message.js." : report.diagnosis || firstFailure.message}</p>
              <p><strong>What we changed.</strong> We {checkedFix.kind === "insert" ? "added" : "replaced the line with"} <code><CommandText command={checkedFix.added} /></code> in the README.</p>
              <p><strong>How we proved it.</strong> We applied that exact README change to the same version, started a second clean sandbox with the same settings, and every required step passed from step one.</p>
            </>
          ) : firstTryPassed ? (
            <>
              <p>The README setup worked as written. Every required step passed in a clean environment. No README change was needed.</p>
              {baseline.steps.some((step) => step.kind === "HTTP_READINESS" && step.httpStatus === 404) && (
                <p>The server responded with HTTP 404. This check counts responses below 500 as a pass.</p>
              )}
            </>
          ) : (
            <>
              {(verified || verdict === "PASSED") && <p>Some evidence is unavailable. Open Technical details to see what was saved.</p>}
              {verdict === "NOT_SUPPORTED" && <p>MistClone could not check this README setup.</p>}
              {verdict === "UNVERIFIED" && !firstFailure && <p>The setup check did not finish. We could not prove a fix.</p>}
              {firstFailure && verdict !== "PASSED" ? <p><strong>First try.</strong> <StepProblem step={firstFailure} /></p>
                : baseline && verdict !== "PASSED" && <p>No README failure was recorded.</p>}
              {firstFailure && report.diagnosis && verdict === "UNVERIFIED" && <p><strong>What went wrong.</strong> {report.diagnosis}</p>}
              {verdict !== "VERIFIED_FIX" && verdict !== "PASSED" && showReportReason && <p>{message}</p>}
              {verdict === "UNVERIFIED" && <FixNotProved report={report} />}
              {verdict === "NOT_SUPPORTED" && <p>Review the <Link href="/support">setup MistClone can check</Link>.</p>}
            </>
          )}
        </div>
      </header>
      <div className="result-grid">
        <div className="result-evidence">
          {checkedFix && <VerifiedFix edit={checkedFix} repositoryUrl={report.repositoryUrl} sample={sample} />}
          {!!(baseline?.steps.length || verification?.steps.length) && (
            <section className="setup-card result-proof" aria-labelledby="result-proof-title">
              <header className="setup-panel-heading">
                <h2 id="result-proof-title">The proof</h2>
                <span>{checkedFix ? "Same version, two separate sandboxes" : verification ? "First and second try" : "First try"}</span>
              </header>
              <SetupProof baseline={baseline} verification={verification} />
            </section>
          )}
          <details className="setup-disclosure"><summary>Full log</summary><SetupLog entries={entries} /></details>
          <details className="setup-disclosure" id="result-technical-details">
            <summary>Technical details</summary>
            <CheckTimeline evidence={{ ...report, elapsedMs }} sample={sample} showResultReason={false} />
          </details>
        </div>
        <aside className="result-aside" aria-label="Result at a glance">
          <dl className="setup-card result-totals">
            <div><dt>First try</dt><dd>{attemptLabel(baseline)}</dd></div>
            <div><dt>Second try</dt><dd>{attemptLabel(verification)}</dd></div>
            {elapsedMs != null && Number.isFinite(elapsedMs) && <div><dt>Time</dt><dd>{durationLabel(elapsedMs)}</dd></div>}
            <div><dt>AI cost</dt><dd>{costLabel}</dd></div>
          </dl>
          <section className="setup-card" aria-labelledby="report-share-title">
            <header className="setup-panel-heading"><h2 id="report-share-title">When you share it</h2></header>
            <div className="report-share">
              <span className="brand-icon" aria-hidden="true"><span /><span /><span /></span>
              <p className="report-share-title">{title.slice(0, -1)}</p>
              <p>{name.split("/").at(-1)}</p>
              {checkedFix && <p>README line {checkedFix.line} {checkedFix.kind === "insert" ? "added" : "changed"}</p>}
              {(checkedFix || firstTryPassed) && <p>{attemptLabel(checkedFix ? verification : baseline)}</p>}
            </div>
          </section>
        </aside>
      </div>
    </article>
  );
}
