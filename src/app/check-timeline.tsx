import type { ReactNode } from "react";
import { normalizeRepositoryUrl, repositoryName, statusLabel } from "../lib/presentation";
import type { Report, Run, RunProgress, Step } from "../lib/types";
import { CommandText } from "./command-text";
import { PinnedCommit, Runtime, VerdictMark } from "./evidence";
import { HomeReadmePreview } from "./home-readme-preview";

type Evidence = Report | RunProgress;
type Tone = "running" | "broken" | "fix" | "proved";

function Entry({ label, title, why, tone, children }: {
  label: string;
  title: ReactNode;
  why: string;
  tone?: Tone;
  children?: ReactNode;
}) {
  return (
    <li className={tone ? `timeline-entry tone-${tone}` : "timeline-entry"}>
      <div className="timeline-label">{label}</div>
      <div className="timeline-body">
        <h3>{title}</h3>
        <p className="timeline-why">{why}</p>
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
  return <time dateTime={iso} title={iso}>{iso.slice(11, 19)} UTC</time>;
}

function readmeLines(step: Step) {
  const [start, end] = step.readmeLines;
  return start === end ? `README line ${start}` : `README lines ${start}–${end}`;
}

function StepEntry({ step, run, output, sampleReplay }: { step: Step; run: Run; output: Evidence["output"]; sampleReplay: boolean }) {
  if (step.status === "PENDING" || step.status === "UNRUN") return null;
  const log = output.filter((chunk) => chunk.attempt === run.attempt && chunk.stepPosition === step.position).map(({ text }) => text).join("");
  if (sampleReplay && (step.status === "RUNNING" || step.status === "INCOMPLETE") && !step.startedAt && !step.finishedAt && !step.message && !log) return null;
  if (step.status === "SKIPPED" && !step.startedAt && !step.finishedAt && !step.message && !log) return null;

  const tone = step.status === "FAILED" ? "broken" : step.status === "PASSED" ? "proved"
    : step.status === "RUNNING" || step.status === "STARTING" ? "running" : undefined;

  return (
    <Entry label={`Run ${run.attempt === "BASELINE" ? 1 : 2} · Step ${step.position}`}
      title={<>{step.command ? <code><CommandText command={step.command} /></code> : "HTTP readiness check"} <span className={`status ${step.status.toLowerCase()}`}>{statusLabel(step.status)}</span></>}
      why={step.kind === "HTTP_READINESS" ? "Check whether the documented local endpoint responds." : "Check the next required setup command in README order."}
      tone={tone}
    >
      <div className="timeline-facts">
        <span>{readmeLines(step)}</span>
        <span>Start <RecordedTime value={step.startedAt} /></span>
        <span>Finish <RecordedTime value={step.finishedAt} /></span>
        {step.exitCode !== null && <span>Exit {step.exitCode}</span>}
        {step.httpStatus !== null && <span>HTTP {step.httpStatus}</span>}
        {step.readinessEndpoint && <code>{step.readinessEndpoint}</code>}
      </div>
      {run.firstFailurePosition !== step.position && step.message && <p className="timeline-message">{step.message}</p>}
      {log && (
        <details className="timeline-output">
          <summary>Terminal output{step.outputTruncated ? " (truncated)" : ""}</summary>
          <pre className="terminal-output" tabIndex={0} aria-label={`Terminal output for step ${step.position}`}>{log.trimEnd()}</pre>
        </details>
      )}
      {!log && step.outputTruncated && <p className="timeline-message">Output truncated.</p>}
    </Entry>
  );
}

function AttemptEntries({ run, output, sampleReplay }: { run: Run; output: Evidence["output"]; sampleReplay: boolean }) {
  const baseline = run.attempt === "BASELINE";
  const number = baseline ? 1 : 2;
  const failure = run.steps.find(({ position }) => position === run.firstFailurePosition);

  return (
    <>
      {run.startedAt && (
        <Entry label={`Sandbox ${number}`} title={baseline ? "Clean sandbox for Run 1" : "Fresh sandbox for Run 2"}
          why={baseline ? "Start with an isolated copy of the pinned commit." : "Replay the exact README edit at the same commit and runtime with no state carried over."}
          tone="running">
          <div className="timeline-facts"><span>Start <RecordedTime value={run.startedAt} /></span><span>Finish <RecordedTime value={run.finishedAt} /></span><span>{statusLabel(run.status)}</span></div>
          <Runtime profile={run.profile} />
        </Entry>
      )}
      {run.steps.map((step) => <StepEntry key={step.position} step={step} run={run} output={output} sampleReplay={sampleReplay} />)}
      {failure && failure.status !== "PENDING" && failure.status !== "UNRUN" && (
        <Entry label={`Run ${number} · Failure`} title="First failure" why="Stop here so the following steps cannot obscure the first problem." tone="broken">
          <p className="timeline-message">{readmeLines(failure)}{failure.command && <> · <code><CommandText command={failure.command} /></code></>}</p>
          {failure.message && <p className="timeline-message">{failure.message}</p>}
        </Entry>
      )}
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

function CheckTotals({ evidence, sample }: { evidence: Evidence; sample: boolean }) {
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
        {[evidence.baseline, evidence.verification].map((run, index) => run && (
          <div key={run.attempt}><dt>Run {index + 1} required steps</dt><dd>{run.steps.filter(({ status }) => status === "PASSED").length} of {run.steps.length} passed</dd></div>
        ))}
      </dl>
      {usage.length > 0 && (
        <details className="timeline-output">
          <summary>OpenAI usage</summary>
          {usage.map((entry, index) => (
            <p className="timeline-message" key={index}>{entry.model} · {entry.inputTokens.toLocaleString("en-US")} input tokens · {entry.cachedInputTokens.toLocaleString("en-US")} cached input tokens · {entry.cacheWriteTokens.toLocaleString("en-US")} cache write tokens · {entry.outputTokens.toLocaleString("en-US")} output tokens</p>
          ))}
          <p className="timeline-message">Cost uses reported tokens at OpenAI standard rates.</p>
        </details>
      )}
    </>
  );
}

export function CheckTimeline({ evidence, sample = false, githubReadmeUrl }: { evidence: Evidence; sample?: boolean; githubReadmeUrl?: string }) {
  const { baseline, verification, output, diagnosis, diagnosisStarted, diagnosisModel, certainty, readmeDiff, verdict } = evidence;
  const phase = "phase" in evidence ? evidence.phase : "COMPLETE";
  const complete = phase === "COMPLETE";
  const sampleReplay = sample && "phase" in evidence;
  const steps = baseline?.steps.length ?? 0;
  const repository = normalizeRepositoryUrl(evidence.repositoryUrl);

  return (
    <section className="check-timeline" aria-labelledby="check-timeline-title">
      <h2 id="check-timeline-title">Check timeline</h2>
      <ol className="timeline-entries">
        <Entry label="Repository" title={evidence.commitSha ? "Commit pinned" : "Repository submitted"}
          why={evidence.commitSha ? "Use one fixed repository revision for every setup attempt." : "Use this repository to find the README and check whether its setup is supported."}>
          <p className="timeline-message">{repository ? <a href={repository}>{repositoryName(repository)}</a> : evidence.repositoryUrl}</p>
          {evidence.commitSha && <PinnedCommit sha={evidence.commitSha} />}
        </Entry>
        {steps > 0 && (
          <Entry label="README plan" title={`${steps} required setup ${steps === 1 ? "step" : "steps"} selected`}
            why="Follow the fenced setup commands in README order." />
        )}
        {baseline && <AttemptEntries run={baseline} output={output} sampleReplay={sampleReplay} />}
        {(diagnosis || diagnosisStarted || phase === "DIAGNOSING") && (
          <Entry label="Diagnosis" title={diagnosis ? "Review of the first failure" : diagnosisStarted ? "Failure review started" : "Failure review queued"}
            why="Use the failed command and its output to determine whether a README edit can help." tone="fix">
            {diagnosis && <p className="timeline-message">{diagnosis}</p>}
            {(diagnosisModel || certainty) && <div className="timeline-facts">
              {diagnosisModel && <span>Model <code>{diagnosisModel}</code></span>}
              {certainty && <span>Certainty {certainty}</span>}
            </div>}
          </Entry>
        )}
        {readmeDiff && (
          <Entry label="README edit" title="Exact README change" why="Keep the exact patch that the second run can apply to the pinned commit." tone="fix">
            <HomeReadmePreview diff={readmeDiff} id="timeline-readme" githubReadmeUrl={githubReadmeUrl} />
          </Entry>
        )}
        {verification && <AttemptEntries run={verification} output={output} sampleReplay={sampleReplay} />}
        {complete && (
          <Entry label="Result" title={verdict ? <VerdictMark verdict={verdict} /> : "Check complete"}
            why={verdict === "VERIFIED_FIX" ? "Every required step passed in the fresh replay with the exact README edit." : "Summarize the outcome and the recorded work for this check."}
            tone={verdict === "PASSED" || verdict === "VERIFIED_FIX" ? "proved" : undefined}>
            <CheckTotals evidence={evidence} sample={sample} />
          </Entry>
        )}
      </ol>
      {complete && !verification && verdict === "PASSED" && <p className="timeline-note">The original setup passed. No replay was needed.</p>}
      {complete && !readmeDiff && verdict && verdict !== "PASSED" && <p className="timeline-note">No README diff available.</p>}
      {complete && !verification && verdict && verdict !== "PASSED" && <p className="timeline-note">{sample ? "This sample has no verification run." : "Verification is unavailable for this check."}</p>}
    </section>
  );
}
