import { Fragment, type ReactNode } from "react";
import { trimLeadingBlankLines } from "../lib/check-display";
import { checkMessage, normalizeRepositoryUrl, repositoryName, statusLabel } from "../lib/presentation";
import { recordedPass, recordedVerifiedFix } from "../lib/report-evidence";
import type { Report, Run, RunProgress, Step } from "../lib/types";
import { CommandText } from "./command-text";
import { PinnedCommit, Runtime, VerdictMark } from "./evidence";
import { HomeReadmePreview } from "./home-readme-preview";

type Evidence = Report | RunProgress;
type Tone = "running" | "broken" | "fix" | "proved";

function Entry({ label, title, why, tone, children }: {
  label: string;
  title: ReactNode;
  why?: string;
  tone?: Tone;
  children?: ReactNode;
}) {
  return (
    <li className={tone ? `timeline-entry tone-${tone}` : "timeline-entry"}>
      <div className="timeline-label">{label}</div>
      <div className="timeline-body">
        <h3>{title}</h3>
        {why && <p className="timeline-why">{why}</p>}
        {children}
      </div>
    </li>
  );
}

function RecordedTime({ value }: { value: string | null | undefined }) {
  if (!value) return "Unavailable";
  const time = new Date(value);
  if (!Number.isFinite(time.valueOf())) return "Unavailable";
  const iso = time.toISOString();
  return <time dateTime={iso}>{iso.replace("T", " ").replace("Z", " UTC")}</time>;
}

export function TechnicalDetails({ children }: { children: ReactNode }) {
  return <details className="timeline-details"><summary>Technical details</summary>{children}</details>;
}

function tryLabel(run: Run) {
  return run.attempt === "BASELINE" ? "First try" : "Second try";
}

export function RunTechnicalFacts({ run }: { run: Run }) {
  return (
    <>
      <div className="timeline-facts">
        {run.startedAt && <span>Started <RecordedTime value={run.startedAt} /></span>}
        {run.finishedAt ? <span>Finished <RecordedTime value={run.finishedAt} /></span>
          : run.status === "RUNNING" && <span>Still running</span>}
      </div>
      <Runtime profile={run.profile} />
    </>
  );
}

export function StepTechnicalFacts({ step }: { step: Step }) {
  return (
    <div className="timeline-facts">
      {step.startedAt && <span>{step.status === "STARTING" ? "Launch requested" : "Started"} <RecordedTime value={step.startedAt} /></span>}
      {step.status === "STARTING" && <span>Waiting for launch confirmation</span>}
      {step.finishedAt && <span>Finished <RecordedTime value={step.finishedAt} /></span>}
      {step.exitCode !== null && <span>Exit code {step.exitCode}</span>}
      {step.httpStatus !== null && <span>HTTP {step.httpStatus}</span>}
      {step.readinessEndpoint && <code>{step.readinessEndpoint}</code>}
      {step.outputTruncated && <span>Output truncated</span>}
    </div>
  );
}

function readmeLines(step: Step) {
  const [start, end] = step.readmeLines;
  return start === end ? `README line ${start}` : `README lines ${start}–${end}`;
}

function commandPurpose(step: Step) {
  if (step.kind === "HTTP_READINESS") return "Check whether the local server responds.";
  const command = step.command?.trim();
  if (command === "npm ci") return "Install the packages listed in the lockfile.";
  if (command === "npm install" || command === "npm i") return "Install the project's packages.";
  if (command === "npm test" || command === "npm t") return "Run the project's test script.";
  if (command === "npm start") return "Run the project's start script.";

  const script = /^npm\s+run(?:-script)?\s+([\w:.-]+)$/.exec(command ?? "")?.[1];
  if (script) return `Run the project's ${script} script.`;
  return "Follow this setup instruction from the README.";
}

function StepEntry({ step, run, output, sampleReplay, fixVerified }: { step: Step; run: Run; output: Evidence["output"]; sampleReplay: boolean; fixVerified: boolean }) {
  if (step.status === "PENDING" || (sampleReplay && run.status === "CANCELLED" && step.status === "UNRUN")) return null;
  const log = trimLeadingBlankLines(
    output.filter((chunk) => chunk.attempt === run.attempt && chunk.stepPosition === step.position).map(({ text }) => text).join(""),
  ).trimEnd();
  if (sampleReplay && (step.status === "RUNNING" || step.status === "INCOMPLETE") && !step.startedAt && !step.finishedAt && !step.message && !log) return null;
  if (step.status === "SKIPPED" && run.status === "RUNNING" && !step.startedAt && !step.finishedAt && !step.message && !log) return null;

  const duration = step.startedAt && step.finishedAt ? Date.parse(step.finishedAt) - Date.parse(step.startedAt) : NaN;
  const stillRunning = run.status === "RUNNING" && step.status === "RUNNING" && !step.finishedAt;
  const tone = step.status === "FAILED" ? "broken" : step.status === "PASSED" ? "proved"
    : step.status === "RUNNING" || step.status === "STARTING" ? "running" : undefined;
  const plainMessage = fixVerified
    ? step.status === "UNRUN" ? "The check stopped at the first failure." : step.message
    : checkMessage(step.message);
  const originalMessage = step.message !== plainMessage ? step.message : null;
  const message = run.firstFailurePosition === step.position ? null : plainMessage
    ?? (step.status === "UNRUN" && run.firstFailurePosition !== null && step.position > run.firstFailurePosition
      ? "The check stopped at the first failure." : null);
  const hasTechnicalDetails = Boolean(step.startedAt || step.finishedAt || stillRunning || step.exitCode !== null
    || step.httpStatus !== null || step.readinessEndpoint || originalMessage || log || step.outputTruncated || step.status === "STARTING");

  return (
    <Entry label={`${tryLabel(run)} · Step ${step.position}`}
      title={<>{step.command ? <code><CommandText command={step.command} /></code> : "HTTP readiness check"} <span className={`status ${step.status.toLowerCase()}`}>{statusLabel(step.status)}</span></>}
      why={commandPurpose(step)}
      tone={tone}
    >
      <div className="timeline-facts">
        <span>{readmeLines(step)}</span>
        {stillRunning && <span>Still running</span>}
        {Number.isFinite(duration) && duration >= 0 && <span>{elapsedLabel(duration)} elapsed</span>}
        {step.httpStatus !== null && <span>HTTP {step.httpStatus}</span>}
      </div>
      {message && <p className="timeline-message">{message}</p>}
      {hasTechnicalDetails && (
        <TechnicalDetails>
          <StepTechnicalFacts step={step} />
          {originalMessage && <p className="timeline-message"><strong>Recorded message.</strong> {originalMessage}</p>}
          {(log || step.outputTruncated) && <p className="timeline-message">Terminal output{step.outputTruncated ? " (truncated)" : ""}</p>}
          {log && <pre className="terminal-output" tabIndex={0} aria-label={`Terminal output for step ${step.position}`}>{log}</pre>}
        </TechnicalDetails>
      )}
    </Entry>
  );
}

function AttemptEntries({ run, output, sampleReplay, fixVerified = false }: { run: Run; output: Evidence["output"]; sampleReplay: boolean; fixVerified?: boolean }) {
  const baseline = run.attempt === "BASELINE";
  const label = tryLabel(run);

  return (
    <>
      {run.startedAt && (
        <Entry label={label} title={baseline ? "Clean environment for the first try" : "Fresh environment for the second try"}
          why={baseline ? "Use a clean copy of the selected version to test the original instructions." : "Start the setup again in a separate environment."}
          tone={run.status === "RUNNING" ? "running" : undefined}>
          <div className="timeline-facts"><span>{statusLabel(run.status)}</span></div>
          <TechnicalDetails>
            <RunTechnicalFacts run={run} />
          </TechnicalDetails>
        </Entry>
      )}
      {run.steps.map((step) => (
        <Fragment key={step.position}>
          <StepEntry step={step} run={run} output={output} sampleReplay={sampleReplay} fixVerified={fixVerified} />
          {step.position === run.firstFailurePosition && step.status === "FAILED" && (
            <Entry label={label} title="First failure" tone="broken">
              <p className="timeline-message">{readmeLines(step)}{step.command && <> · <code><CommandText command={step.command} /></code></>}</p>
              {step.message && <p className="timeline-message">{fixVerified ? step.message : checkMessage(step.message)}</p>}
            </Entry>
          )}
        </Fragment>
      ))}
    </>
  );
}

function elapsedLabel(milliseconds: number | null | undefined) {
  if (milliseconds == null || !Number.isFinite(milliseconds) || milliseconds < 0) return "Unavailable";
  const seconds = Math.floor(milliseconds / 1000);
  if (seconds === 0 && milliseconds > 0) return "< 1 s";
  const minutes = Math.floor(seconds / 60);
  return minutes ? `${minutes}m ${seconds % 60}s` : `${seconds}s`;
}

export function CheckTotals({ evidence, sample, originalMessage }: { evidence: Evidence; sample: boolean; originalMessage: string | null }) {
  const usage = evidence.modelUsage ?? [];
  const sum = usage.reduce((total, entry) => total + entry.costUsd, 0);
  const cost = sum === 0 ? "$0.00" : `$${sum.toFixed(9).replace(/0+$/, "")}`;
  const costLabel = usage.length ? `${cost}${evidence.modelUsageIncomplete ? " recorded (incomplete)" : ""}`
    : evidence.modelUsageIncomplete ? "Usage incomplete" : !sample && evidence.modelUsage ? "$0.00" : "Unavailable";

  return (
    <>
      <dl className="timeline-totals">
        <div><dt>Total elapsed</dt><dd>{elapsedLabel(evidence.elapsedMs)}</dd></div>
        <div><dt>OpenAI cost</dt><dd>{costLabel}</dd></div>
        {[evidence.baseline, evidence.verification].map((run) => run && (
          <div key={run.attempt}><dt>{tryLabel(run)} required steps</dt><dd>{run.steps.filter(({ status }) => status === "PASSED").length} of {run.steps.length} passed</dd></div>
        ))}
      </dl>
      {(usage.length > 0 || originalMessage) && (
        <TechnicalDetails>
          {originalMessage && <p className="timeline-message"><strong>Recorded message.</strong> {originalMessage}</p>}
          {usage.length > 0 && (
            <>
              <p className="timeline-message">OpenAI usage</p>
              {usage.map((entry, index) => (
                <p className="timeline-message" key={index}>{entry.model} · {entry.inputTokens.toLocaleString("en-US")} input tokens · {entry.cachedInputTokens.toLocaleString("en-US")} cached input tokens · {entry.cacheWriteTokens.toLocaleString("en-US")} cache write tokens · {entry.outputTokens.toLocaleString("en-US")} output tokens</p>
              ))}
              <p className="timeline-message">Cost uses reported tokens at OpenAI standard rates.</p>
            </>
          )}
        </TechnicalDetails>
      )}
    </>
  );
}

export function CheckTimeline({ evidence, sample = false, showResultReason = true }: {
  evidence: Evidence;
  sample?: boolean;
  showResultReason?: boolean;
}) {
  const { baseline, verification, output, diagnosis, diagnosisStarted, diagnosisModel, certainty, readmeDiff, verdict } = evidence;
  const phase = "phase" in evidence ? evidence.phase : "COMPLETE";
  const complete = phase === "COMPLETE";
  const sampleReplay = sample && "phase" in evidence;
  const passed = complete && verdict === "PASSED" && recordedPass(baseline);
  const verified = complete && verdict === "VERIFIED_FIX" && Boolean(recordedVerifiedFix(evidence));
  const successVerdict = verdict === "PASSED" || verdict === "VERIFIED_FIX";
  const unconfirmedSuccess = successVerdict && !passed && !verified;
  const plainReason = checkMessage(evidence.message);
  const reason = showResultReason && !unconfirmedSuccess ? plainReason : null;
  const originalMessage = unconfirmedSuccess || evidence.message !== plainReason ? evidence.message ?? null : null;
  const steps = baseline?.steps.length ?? 0;
  const repository = normalizeRepositoryUrl(evidence.repositoryUrl);
  const tested = output.length > 0 || [baseline, verification].some((run) => run?.steps.some(({ status, startedAt }) =>
    (status === "RUNNING" && (!sampleReplay || startedAt)) || status === "PASSED" || status === "FAILED"
    || status === "TIMED_OUT" || status === "BLOCKED"));

  return (
    <section className="check-timeline" aria-labelledby="check-timeline-title">
      <h2 id="check-timeline-title">Check timeline</h2>
      <ol className="timeline-entries">
        <Entry label="Repository" title={evidence.commitSha
          ? tested ? "Exact version we tested" : "Version selected for this check"
          : "Repository submitted"}>
          <p className="timeline-message">{repository && !sample ? <a href={repository}>{repositoryName(repository)}</a> : repository ? repositoryName(repository) : evidence.repositoryUrl}</p>
          {evidence.commitSha && <PinnedCommit sha={evidence.commitSha} label="" />}
        </Entry>
        {steps > 0 && (
          <Entry label="README plan" title={`${steps} required setup ${steps === 1 ? "step" : "steps"} selected`}
            why="Follow the setup commands in the order they appear in the README." />
        )}
        {baseline && <AttemptEntries run={baseline} output={output} sampleReplay={sampleReplay} fixVerified={verified} />}
        {(diagnosis || diagnosisStarted || phase === "DIAGNOSING") && (
          <Entry label="Diagnosis" title={diagnosis ? "Review of the first failure" : diagnosisStarted ? "Failure review started" : "Failure review queued"}
            why={diagnosis ? undefined : "Check whether a README change can address the failure."} tone="fix">
            {diagnosis && <p className="timeline-message">{diagnosis}</p>}
            {certainty && <p className="timeline-message">{certainty === "likely" ? "Likely cause" : "Cause uncertain"}</p>}
            {diagnosisModel && <TechnicalDetails><p className="timeline-message">Model <code>{diagnosisModel}</code></p></TechnicalDetails>}
          </Entry>
        )}
        {readmeDiff && (
          <Entry label="README edit" title="Exact README change" why="This is the change proposed for the second try." tone="fix">
            <HomeReadmePreview diff={readmeDiff} id="timeline-readme" />
          </Entry>
        )}
        {verification && <AttemptEntries run={verification} output={output} sampleReplay={sampleReplay} />}
        {complete && (
          <Entry label="Result" title={verdict ? <VerdictMark verdict={verdict} /> : "Check complete"}
            why={verified && !reason ? "Every required step passed on the second try with the exact README change." : undefined}
            tone={passed || verified ? "proved" : undefined}>
            {reason && <p className="timeline-message">{reason}</p>}
            <CheckTotals evidence={evidence} sample={sample} originalMessage={originalMessage} />
          </Entry>
        )}
      </ol>
      {passed && !verification && !reason && <p className="timeline-note">The original setup passed on the first try.</p>}
      {complete && !readmeDiff && verdict && verdict !== "PASSED" && <p className="timeline-note">No README diff available.</p>}
      {complete && baseline && !verification && (verdict === "UNVERIFIED" || verdict === "NOT_SUPPORTED") && <p className="timeline-note">{sample ? "This sample ended after the first try." : "The check ended before a second try."}</p>}
    </section>
  );
}
