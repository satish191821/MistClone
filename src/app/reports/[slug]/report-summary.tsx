import Link from "next/link";
import { checkMessage } from "../../../lib/presentation";
import { recordedPass, recordedVerifiedFix } from "../../../lib/report-evidence";
import type { Report, Run, Step } from "../../../lib/types";
import { CommandText } from "../../command-text";
import { VerdictMark } from "../../evidence";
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
        {problem ? <>Review the second try in the <a href="#check-timeline-title">timeline</a> and address that problem before changing the README.</>
          : report.baseline?.status === "FAILED"
            ? <>Review the first try in the <a href="#check-timeline-title">timeline</a> before changing the README.</>
            : <>Review the recorded reason, then <Link href="/">start a new check</Link> to try the setup again.</>}
      </p>
    </>
  );
}

export function ReportSummary({ report, sample }: { report: Report; sample: boolean }) {
  const { baseline, verification, verdict } = report;
  const firstFailure = firstProblem(baseline);
  const message = checkMessage(report.message);
  const verified = verdict === "VERIFIED_FIX";
  const checkedFix = verified ? recordedVerifiedFix(report) : null;
  const firstTryPassed = verdict === "PASSED" && recordedPass(baseline);
  const showReportReason = message && message !== checkMessage(firstFailure?.message)
    && (verdict !== "UNVERIFIED" || message !== checkMessage(firstProblem(verification)?.message));

  return (
    <section className="report-summary" aria-labelledby="report-summary-title">
      <div className="report-summary-heading">
        <h2 id="report-summary-title">Setup summary</h2>
        <VerdictMark verdict={verdict} />
      </div>
      <div className="report-summary-details">
        {verdict === "PASSED" && (
          <>
            <p className="report-summary-lead">{firstTryPassed ? "The README setup worked as written." : "The saved result is a pass, but the full first try is unavailable."}</p>
            {firstTryPassed && <p>Every required setup step passed on the first try in a clean environment. No README change was needed.</p>}
            {baseline?.steps.some((step) => step.kind === "HTTP_READINESS" && step.status === "PASSED" && step.httpStatus === 404) && (
              <p>The server responded with HTTP 404. This check counts responses below 500 as a pass.</p>
            )}
          </>
        )}
        {verdict !== "PASSED" && (
          <>
            <p className="report-summary-lead">
              {checkedFix ? "The README setup failed as written. It passed with one README change."
                : verified ? "The saved result is a verified fix. Some evidence is unavailable."
                  : verdict === "NOT_SUPPORTED" ? "MistClone could not check this README setup."
                    : firstFailure?.status === "FAILED" ? "The README setup did not pass. We could not prove a fix."
                      : "The setup check did not finish. We could not prove a fix."}
            </p>
            {firstFailure ? <p><strong>First try.</strong> <StepProblem step={firstFailure} /></p>
              : baseline && <p><strong>First try.</strong> No README failure was recorded.</p>}
            {!verified && showReportReason && <p>{message}</p>}
            {checkedFix && (
              <p><strong>Second try.</strong> We applied the exact README change to the same version and ran the setup again from the start in a fresh environment with the same settings. Every required step passed.</p>
            )}
            {verified && !checkedFix && <p>The saved evidence does not show the exact change and a complete passing second try on the same version and settings. Review the <a href="#check-timeline-title">timeline</a> for the available evidence.</p>}
            {verdict === "UNVERIFIED" && <FixNotProved report={report} />}
            {verdict === "NOT_SUPPORTED" && (
              <p><strong>What to try next.</strong> Review the <Link href="/support">setup MistClone can check</Link>. There is no verified README change for this report.</p>
            )}
          </>
        )}
      </div>
      {checkedFix && <VerifiedFix edit={checkedFix} repositoryUrl={report.repositoryUrl} sample={sample} />}
      {sample && <Link className="button secondary" href={`/runs/${report.slug}`}>Replay sample <span aria-hidden="true">→</span></Link>}
    </section>
  );
}
