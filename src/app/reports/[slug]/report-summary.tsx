import Link from "next/link";
import { attemptLabel, durationLabel, firstStepError, lineRange, setupLog } from "../../../lib/check-display";
import { sampleElapsedMs } from "../../../lib/playback";
import { checkMessage, repositoryName } from "../../../lib/presentation";
import { recordedPass, recordedVerifiedFix } from "../../../lib/report-evidence";
import { installOnlyPassed, reproducibleSetup } from "../../../lib/reproduce-setup";
import type { Report, Run, Step } from "../../../lib/types";
import { CommandText } from "../../command-text";
import { CheckTimeline } from "../../check-timeline";
import { SetupLog } from "../../setup-log";
import { SetupProof } from "../../setup-proof";
import { SetupSelection } from "../../setup-selection";
import { VerifiedFix } from "./verified-fix";
import { InstalledPackages, SetupInstructions } from "./setup-instructions";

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
  const message = step.message;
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

export function ReportSummary({ report, sample, replay = false }: { report: Report; sample: boolean; replay?: boolean }) {
  const { baseline, verification, verdict } = report;
  const firstFailure = firstProblem(baseline);
  const message = checkMessage(report.message);
  const verified = verdict === "VERIFIED_FIX";
  const checkedFix = verified ? recordedVerifiedFix(report) : null;
  const firstTryPassed = verdict === "PASSED" && recordedPass(baseline);
  const installOnly = installOnlyPassed(report);
  const missingEvidence = (verified && !checkedFix) || (verdict === "PASSED" && !firstTryPassed);
  const diagnosis = report.diagnosis?.trim();
  const preflightReason = !firstFailure && !firstTryPassed && !checkedFix && !missingEvidence ? message : null;

  const name = repositoryName(report.repositoryUrl);
  const title = checkedFix ? "Fixed and tested." : installOnly ? "Install works." : firstTryPassed ? report.setupSelection ? "Selected commands passed." : "Works as written."
    : verified || verdict === "PASSED" ? "Evidence unavailable." : verdict === "NOT_SUPPORTED" ? "Setup not supported." : "Couldn’t prove a fix.";
  const emphasis = title.slice(title.lastIndexOf(" ") + 1);
  const elapsedMs = sample ? sampleElapsedMs(report) : report.elapsedMs;
  const setup = sample ? null : reproducibleSetup(report);
  const entries = setupLog(report);
  const usage = report.modelUsage ?? [];
  const cost = usage.reduce((sum, entry) => sum + entry.costUsd, 0);
  const costLabel = usage.length || (report.modelUsage && !report.modelUsageIncomplete)
    ? `$${cost === 0 ? "0.00" : Number(cost.toPrecision(3)).toString()}${report.modelUsageIncomplete ? " (partial)" : ""}`
    : report.modelUsageIncomplete ? "Incomplete" : "Unavailable";
  const stepCount = baseline?.steps.length ?? 0;
  const firstError = firstFailure?.status === "FAILED"
    ? firstStepError(entries.find(({ id }) => id === `BASELINE-${firstFailure.position}-output`)?.text)
    : undefined;
  const secondProblem = firstProblem(verification);
  const serverStatus = baseline?.steps.find((step) => step.kind === "HTTP_READINESS" && step.status === "PASSED")?.httpStatus;
  const changeReason = missingEvidence ? "The saved evidence is incomplete."
    : verdict === "NOT_SUPPORTED" ? "The setup could not be checked here."
      : report.readmeDiff ? "The check couldn’t verify the proposed edit." : "The check didn’t find a supported README edit.";
  const showTimelineReason = !checkedFix && !firstTryPassed && !preflightReason
    && message !== checkMessage(firstFailure?.message) && message !== checkMessage(secondProblem?.message);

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
        <dl className="result-intro">
          <div>
            <dt>README said</dt>
            <dd>{firstFailure?.command
              ? <>Run <code><CommandText command={firstFailure.command} /></code> on line {lineRange(firstFailure.readmeLines)}.</>
              : stepCount ? <>Follow {stepCount} setup {stepCount === 1 ? "step" : "steps"} in order.</> : "No setup steps were recorded."}</dd>
          </div>
          <div>
            <dt>What broke</dt>
            <dd>
              {firstTryPassed ? report.setupSelection ? "The selected commands ran successfully." : "The README setup worked as written."
                : firstFailure && verdict !== "PASSED" ? firstError ? <code>{firstError}</code> : <StepProblem step={firstFailure} />
                  : preflightReason ?? "No README failure was recorded."}
              {diagnosis && <p className="result-diagnosis">{diagnosis}</p>}
            </dd>
          </div>
          <div>
            <dt>We changed</dt>
            <dd>{checkedFix
              ? <>{checkedFix.kind === "insert" ? "Added" : "Replaced the failing line with"} <code><CommandText command={checkedFix.added} /></code>.</>
              : firstTryPassed ? "No README change was needed."
                : <>Nothing was changed in the repository. {changeReason}</>}</dd>
          </div>
          <div>
            <dt>Proof</dt>
            <dd>{checkedFix ? "Same version, same settings, fresh sandbox. Every required step passed from step one."
              : firstTryPassed ? <>{installOnly ? "The install passed." : report.setupSelection ? "The result covers the selected README lines." : "Every required step passed on the first try."}{serverStatus != null && <> The server responded with HTTP {serverStatus}.</>}{serverStatus != null && serverStatus >= 400 && " Responses below 500 count as a pass."}</>
                : missingEvidence ? "Some evidence is unavailable. Review Technical details, then run the check again."
                  : verdict === "NOT_SUPPORTED" ? <><Link href="/support">See supported setups</Link> before running another check.</>
                    : secondProblem ? <>Second try. <StepProblem step={secondProblem} /> Review that step in Technical details before retrying.</>
                      : verification ? "Review the second try in Technical details, then run the check again."
                        : diagnosis && report.certainty === "likely" ? "Address the cause above, then run the check again."
                          : firstFailure ? "Review the first try in Technical details before changing the README."
                            : <Link href="/">Start a new check</Link>}</dd>
          </div>
        </dl>
      </header>
      <div className="result-grid">
        <div className="result-evidence">
          {report.setupSelection && <SetupSelection selection={report.setupSelection} passed={firstTryPassed} />}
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
          {setup && <SetupInstructions setup={setup} elapsedMs={elapsedMs} />}
          {!sample && report.commitSha && <InstalledPackages summary={report.installSummary} />}
          <details className="setup-disclosure"><summary>Full log</summary><SetupLog entries={entries} /></details>
          <details className="setup-disclosure" id="result-technical-details">
            <summary>Technical details</summary>
            <CheckTimeline evidence={{ ...report, elapsedMs }} sample={sample} showResultReason={showTimelineReason} />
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
              {installOnly && <p>App server not tested; the README gives no supported address.</p>}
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
