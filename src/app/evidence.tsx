import type { Report, RuntimeProfile } from "../lib/types";
import { verdictLabels } from "../lib/presentation";

export function PinnedCommit({ sha, label = "The exact version we tested" }: { sha: string | null; label?: string }) {
  return (
    <div className="commit-line">
      {label && <span>{label}</span>}
      {sha ? (
        <details className="commit-details">
          <summary data-sha={sha} aria-label={`Commit ${sha.slice(0, 7)}, reveal full SHA`}><code>{sha.slice(0, 7)}</code></summary>
          <code className="full-commit">{sha}</code>
        </details>
      ) : <span>Unavailable</span>}
    </div>
  );
}

export function VerdictMark({ verdict }: { verdict: Report["verdict"] }) {
  const verified = verdict === "VERIFIED_FIX";
  const mark = verified || verdict === "PASSED" ? "✓" : "–";

  return (
    <span className={verified ? "stamp" : `status result-status ${verdict.toLowerCase()}`}>
      <span aria-hidden="true">{mark} </span>{verdictLabels[verdict]}
    </span>
  );
}

export function Runtime({ profile }: { profile: RuntimeProfile }) {
  return (
    <>
      <p className="timeline-message">Runtime profile</p>
      <dl className="runtime-grid">
        <div><dt>Node.js</dt><dd>{profile.nodeVersion}</dd></div>
        <div><dt>npm</dt><dd>{profile.npmVersion}</dd></div>
        <div><dt>Image</dt><dd>{profile.imageRevision}</dd></div>
        <div><dt>CPU</dt><dd>{profile.vcpus} vCPU</dd></div>
        <div><dt>Memory</dt><dd>{profile.memoryMiB} MiB</dd></div>
        <div><dt>Runtime limits</dt><dd>{profile.limitsId}</dd></div>
        <div><dt>Network policy</dt><dd>{profile.networkPolicyId}</dd></div>
      </dl>
    </>
  );
}
