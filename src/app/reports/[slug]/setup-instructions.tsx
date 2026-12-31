import type { InstallSummary } from "../../../lib/install-summary";
import type { reproducibleSetup } from "../../../lib/reproduce-setup";
import { Command } from "../../command-text";
import { CopyReadmeLine } from "./copy-readme-line";

export function SetupInstructions({ setup }: {
  setup: NonNullable<ReturnType<typeof reproducibleSetup>>;
}) {
  return (
    <details className="setup-disclosure result-instructions">
      <summary>Run it yourself</summary>
      <div className="reproduce-body">
        <p>Check out the tested version and run the setup in order.</p>
        <div className="reproduce-commands">
          {setup.commands.split("\n").map((command, index) => <Command key={index} command={command} />)}
        </div>
        <CopyReadmeLine line={setup.commands} all />
      </div>
    </details>
  );
}

export function InstalledPackages({ summary }: { summary?: InstallSummary | null }) {
  return (
    <details className="setup-disclosure">
      <summary>What gets installed</summary>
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
    </details>
  );
}
