import { durationLabel } from "../../../lib/check-display";
import type { InstallSummary } from "../../../lib/install-summary";
import type { reproducibleSetup } from "../../../lib/reproduce-setup";
import { CopyReadmeLine } from "./copy-readme-line";

export function SetupInstructions({ setup, elapsedMs }: {
  setup: NonNullable<ReturnType<typeof reproducibleSetup>>;
  elapsedMs?: number | null;
}) {
  return (
    <section className="setup-card result-instructions" aria-labelledby="run-yourself">
      <header className="setup-panel-heading">
        <h2 id="run-yourself">Run it yourself</h2>
        <CopyReadmeLine line={setup.commands} all />
      </header>
      <dl className="reproduce-runtime">
        <div><dt>Node.js</dt><dd>{setup.profile.nodeVersion || "Unavailable"}</dd></div>
        <div><dt>npm</dt><dd>{setup.profile.npmVersion || "Unavailable"}</dd></div>
        <div><dt>Total check time</dt><dd>{durationLabel(elapsedMs)}</dd></div>
      </dl>
      <div className="reproduce-body">
        <pre className="reproduce-checkout"><code>{setup.checkout.join("\n")}</code></pre>
        <ol className="reproduce-steps">
          {setup.steps.map(({ position, command, output, readinessEndpoint, httpStatus }) => (
            <li key={position}>
              <pre><code>{command}</code></pre>
              <div>
                <strong>You should see</strong>
                {readinessEndpoint && httpStatus != null && (
                  <p><code>{readinessEndpoint}</code> answered HTTP {httpStatus}.</p>
                )}
                {output && <pre>{output}</pre>}
                {!output && !(readinessEndpoint && httpStatus != null) && <p>No short output line was saved.</p>}
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

export function InstalledPackages({ summary }: { summary?: InstallSummary | null }) {
  return (
    <section className="setup-card" aria-labelledby="installed-packages">
      <header className="setup-panel-heading"><h2 id="installed-packages">What gets installed</h2></header>
      <div className="reproduce-body install-summary">
        {summary ? (
          <>
            <dl className="reproduce-runtime">
              <div><dt>Packages in the lockfile</dt><dd>{summary.packageCount}</dd></div>
              <div><dt>Packages with install scripts</dt><dd>{summary.installScriptCount}</dd></div>
              <div><dt>Sources outside the npm registry</dt><dd>{summary.outsideRegistryCount} packages</dd></div>
            </dl>
            {summary.unknownSourceCount > 0 && <p>Could not tell where {summary.unknownSourceCount} {summary.unknownSourceCount === 1 ? "package comes" : "packages come"} from.</p>}
            <p>Counts come from the pinned <code>package-lock.json</code>. Install scripts are code npm can run during setup.</p>
          </>
        ) : <p>Package counts, install scripts, and sources could not be determined from the pinned <code>package-lock.json</code>.</p>}
        <p>This is not a virus scan.</p>
      </div>
    </section>
  );
}
