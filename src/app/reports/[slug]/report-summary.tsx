import Link from "next/link";
import { firstStepError, lineRange, setupLog, stepText } from "../../../lib/check-display";
import { sampleElapsedMs } from "../../../lib/playback";
import { checkMessage, repositoryName, statusLabel } from "../../../lib/presentation";
import { recordedPass, recordedVerifiedFix } from "../../../lib/report-evidence";
import { installOnlyPassed, reproducibleSetup, setupOutput } from "../../../lib/reproduce-setup";
import type { Report, Run, Step } from "../../../lib/types";
import { Command } from "../../command-text";
import { CheckTimeline } from "../../check-timeline";
import { PinnedCommit } from "../../evidence";
import { SetupSelection } from "../../setup-selection";
import { ReportLog } from "./report-log";
import { VerifiedFix } from "./verified-fix";
import { CopyReadmeLine } from "./copy-readme-line";
import { InstalledPackages, SetupInstructions } from "./setup-instructions";

function firstProblem(run: Run | null) {
  return run?.steps.find((step) => step.position === run.firstFailurePosition)
    ?? run?.steps.find(({ status }) => ["FAILED", "BLOCKED", "TIMED_OUT", "INCOMPLETE"].includes(status));
}

function stepLocation(step: Step) {
  return `README ${step.readmeLines[0] === step.readmeLines[1] ? "line" : "lines"} ${lineRange(step.readmeLines)}`;
}

const failedStatuses = ["FAILED", "BLOCKED", "TIMED_OUT", "INCOMPLETE"];

export function ReportSummary({ report, sample, replay = false }: { report: Report; sample: boolean; replay?: boolean }) {
  const { baseline, verification, verdict } = report;
  const checkedFix = verdict === "VERIFIED_FIX" ? recordedVerifiedFix(report) : null;
  const firstTryPassed = verdict === "PASSED" && recordedPass(baseline);
  const installOnly = installOnlyPassed(report);
  const unsupported = verdict === "NOT_SUPPORTED";
  const missingEvidence = (verdict === "VERIFIED_FIX" && !checkedFix) || (verdict === "PASSED" && !firstTryPassed);
  const title = checkedFix ? "Fixed and tested" : installOnly ? "Install works"
    : firstTryPassed ? report.setupSelection ? "Selected commands passed" : "Setup passed"
      : missingEvidence ? "Evidence unavailable" : unsupported ? "Setup not supported" : "Setup not fixed";
  const resultTone = checkedFix || firstTryPassed ? "passed" : unsupported || missingEvidence ? "neutral" : "failed";
  const evidenceRun = checkedFix ? verification : baseline;
  const entries = setupLog(report);
  const output = new Map(entries.filter(({ tone }) => tone === "output").map(({ id, text }) => [id, text]));
  const firstFailure = firstProblem(baseline);
  const nextFailure = !checkedFix ? firstProblem(verification) ?? firstFailure : firstFailure;
  const failRun = nextFailure === firstFailure ? baseline : verification;
  const failedOutput = nextFailure && output.get(`${failRun?.attempt}-${nextFailure.position}-output`);
  const problemLine = failedOutput ? firstStepError(failedOutput) ?? setupOutput(failedOutput) : undefined;
  const reason = checkMessage(report.message);
  const stepReason = checkMessage(nextFailure?.message);
  const diagnosis = report.diagnosis?.trim();
  const showReason = reason && reason !== diagnosis && reason !== stepReason && !missingEvidence
    && (!diagnosis || report.message !== "No supported README fix could be established.");
  const date = new Date(evidenceRun?.finishedAt ?? report.createdAt);
  const dateKnown = Number.isFinite(date.getTime());
  const setup = sample ? null : reproducibleSetup(report);
  const retry = sample ? `/runs/${report.slug}` : `/?repositoryUrl=${encodeURIComponent(report.repositoryUrl)}`;

  return (
    <article className="setup-page report-page" aria-labelledby="result-title">
      <header className="result-heading">
        <p className="result-repository">{repositoryName(report.repositoryUrl)}{sample && " · Sample report"}</p>
        <h1 id="result-title" data-result={resultTone}>
          {resultTone !== "neutral" && <span aria-hidden="true">{resultTone === "passed" ? "✓" : "×"}</span>}{title}
        </h1>
        {checkedFix && <p>The README change passed from step one in a fresh sandbox at the same commit, with the same settings.</p>}
        {installOnly && <p>App server testing was skipped because the README gives no supported address.</p>}
        {missingEvidence && <p>The saved evidence is incomplete.</p>}
      </header>

      <section className="result-section" aria-labelledby="result-proof-title">
        <h2 id="result-proof-title">How do I know?</h2>
        <div className="result-meta">
          {dateKnown && <time dateTime={date.toISOString()}>{new Intl.DateTimeFormat("en", { dateStyle: "medium", timeZone: "UTC" }).format(date)} (UTC)</time>}
          {report.commitSha && <PinnedCommit sha={report.commitSha} label="Version" />}
        </div>
        {checkedFix && firstFailure && <p className="result-first-failure">First try failed at {stepLocation(firstFailure)}. The steps below are from the fresh run.</p>}
        {evidenceRun && evidenceRun.steps.length > 0 && (
          <div className="result-evidence-box">
            <h3 className="result-evidence-title">{evidenceRun.attempt === "VERIFICATION" ? "Second clean run" : "First try"}</h3>
            <ol className="result-commands">
            {evidenceRun.steps.map((step) => {
              const saved = output.get(`${evidenceRun.attempt}-${step.position}-output`);
              const line = (step.status === "FAILED" ? firstStepError(saved) : undefined) ?? setupOutput(saved)
                ?? saved?.split(/\r\n?|\n/).find((item) => item.trim())?.trim();
              const passed = step.status === "PASSED";
              const failed = failedStatuses.includes(step.status);
              const changed = checkedFix && step.command === checkedFix.added && step.readmeLines[0] === checkedFix.line;
              return (
                <li key={step.position}>
                  <div className="result-command-heading">
                    <span className={`status ${step.status.toLowerCase()}`} role="img" aria-label={statusLabel(step.status)} title={statusLabel(step.status)}>{passed ? "✓" : failed ? "×" : "–"}</span>
                    {step.command ? <Command command={step.command} change={changed ? "added" : undefined} /> : <span>{stepText(step)}</span>}
                    <span className="result-command-line">{stepLocation(step)}</span>
                  </div>
                  {step.httpStatus != null ? <p className="result-output">{step.readinessEndpoint} answered HTTP {step.httpStatus}.</p>
                    : line ? <pre className="result-output">{line}</pre>
                      : <p className="result-output">{step.message ?? (passed || failed ? "No output saved." : statusLabel(step.status))}</p>}
                </li>
              );
            })}
            </ol>
          </div>
        )}
        <ReportLog entries={entries} retry={retry} />
      </section>

      <section className="result-section" aria-labelledby="result-next-title">
        <h2 id="result-next-title">What now?</h2>
        {checkedFix ? <VerifiedFix edit={checkedFix} repositoryUrl={report.repositoryUrl} sample={sample} />
          : firstTryPassed ? <>
            <p>Share this report and check again when the README changes.</p>
            <CopyReadmeLine reportLink />
          </> : unsupported ? <>
            <p>{reason ?? stepReason ?? (firstFailure ? `${stepLocation(firstFailure)} · ${statusLabel(firstFailure.status)}` : "No reason was saved for this unsupported setup.")}</p>
            <Link className="button primary" href="/">Try another repository</Link>
          </> : <>
            {diagnosis && !missingEvidence && <p className="result-diagnosis">{diagnosis}</p>}
            {showReason && <p>{reason}</p>}
            {nextFailure && failRun === verification && (
              <div className="result-retry-error">
                <p>Second try · {stepLocation(nextFailure)} · {statusLabel(nextFailure.status)}</p>
                {nextFailure.command && <Command command={nextFailure.command} />}
                {(problemLine || stepReason) && <pre className="terminal-output">{problemLine ?? stepReason}</pre>}
              </div>
            )}
            <p>{missingEvidence ? "Run the check again to collect fresh evidence."
              : !report.readmeDiff && problemLine?.startsWith("SyntaxError:") && diagnosis && report.certainty === "likely"
                ? "Fix the syntax error in the project code, then run the check again."
                : verification ? "Review the second try before applying the proposed README change."
                  : firstFailure ? "Address the recorded failure, then run the check again."
                    : "Start a new check to collect setup output."}</p>
          </>}
      </section>

      <div className="result-more">
        {report.setupSelection && <SetupSelection selection={report.setupSelection} passed={firstTryPassed} collapsed />}
        {setup && <SetupInstructions setup={setup} />}
        {!sample && report.commitSha && <InstalledPackages summary={report.installSummary} />}
        <details className="setup-disclosure" id="result-technical-details">
          <summary>Technical details</summary>
          <CheckTimeline evidence={{ ...report, elapsedMs: sample ? sampleElapsedMs(report) : report.elapsedMs }} sample={sample} showResultReason={false} />
        </details>
        {replay && <Link href={`/runs/${report.slug}`}>Play saved check</Link>}
      </div>
    </article>
  );
}
