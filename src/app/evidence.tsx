import type { OutputChunk, Run, RuntimeProfile } from "../lib/types";
import { statusLabel } from "../lib/presentation";

export function Runtime({ profile }: { profile: RuntimeProfile }) {
  return (
    <details className="runtime">
      <summary>Runtime profile <span>Node.js {profile.nodeVersion} · npm {profile.npmVersion}</span></summary>
      <dl className="runtime-grid">
        <div><dt>Image</dt><dd>{profile.imageRevision}</dd></div>
        <div><dt>CPU</dt><dd>{profile.vcpus} vCPU</dd></div>
        <div><dt>Memory</dt><dd>{profile.memoryMiB} MiB</dd></div>
        <div><dt>Limits</dt><dd>{profile.limitsId}</dd></div>
        <div><dt>Network policy</dt><dd>{profile.networkPolicyId}</dd></div>
      </dl>
    </details>
  );
}

export function Attempt({ run, output }: { run: Run; output: OutputChunk[] }) {
  const baseline = run.attempt === "BASELINE";
  const headingId = baseline ? "baseline-title" : "verification-title";

  return (
    <section className="attempt" aria-labelledby={headingId}>
      <div className="panel-heading">
        <div>
          <p className="eyebrow">RUN {baseline ? "1" : "2"}</p>
          <h2 id={headingId}>{baseline ? "Baseline" : "Verification"}</h2>
        </div>
        <span className={`status ${run.status.toLowerCase()}`}>{statusLabel(run.status)}</span>
      </div>
      <ol className="steps">
        {run.steps.map((step) => {
          const firstFailure = run.firstFailurePosition === step.position;
          const log = output.filter((chunk) => chunk.attempt === run.attempt && chunk.stepPosition === step.position).map((chunk) => chunk.text).join("");
          const [startLine, endLine] = step.readmeLines;
          return (
            <li key={step.position} value={step.position} className={`step ${firstFailure ? "first-failure" : ""}`}>
              <div className="step-top">
                <span className="step-number" aria-hidden="true">{String(step.position).padStart(2, "0")}</span>
                <div className="step-command">
                  {firstFailure && <span className="failure-label">First failure</span>}
                  <code>{step.command ?? "HTTP readiness check"}</code>
                  <small>README {startLine === endLine ? `line ${startLine}` : `lines ${startLine}–${endLine}`}</small>
                </div>
                <span className={`status ${step.status.toLowerCase()}`}>{statusLabel(step.status)}</span>
              </div>
              {(step.readinessEndpoint || step.exitCode !== null || step.httpStatus !== null || step.message) && (
                <div className="step-details">
                  {step.readinessEndpoint && <code>{step.readinessEndpoint}</code>}
                  {step.exitCode !== null && <span>Exit {step.exitCode}</span>}
                  {step.httpStatus !== null && <span>HTTP {step.httpStatus}</span>}
                  {step.message && <p>{step.message}</p>}
                </div>
              )}
              {log && <pre className="terminal-output" tabIndex={0} aria-label={`Terminal output for step ${step.position}`}>{log.trimEnd()}</pre>}
              {step.outputTruncated && <p className="step-details">Output truncated.</p>}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
