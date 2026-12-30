import type { Report, RuntimeProfile } from "../lib/types";
import { verdictLabels } from "../lib/presentation";

export function PinnedCommit({ sha }: { sha: string | null }) {
  return (
    <div className="commit-line">
      <span>Pinned commit</span>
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
