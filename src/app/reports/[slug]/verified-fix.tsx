import { normalizeRepositoryUrl } from "../../../lib/presentation";
import type { ReadmeEdit } from "../../../lib/report-evidence";
import { CopyReadmeLine } from "./copy-readme-line";

export function VerifiedFix({ edit, repositoryUrl, sample }: {
  edit: ReadmeEdit;
  repositoryUrl: string;
  sample: boolean;
}) {
  const repository = sample ? null : normalizeRepositoryUrl(repositoryUrl);
  const insert = edit.kind === "insert";
  return (
    <section className="setup-card report-fix" aria-labelledby="report-fix-title">
      <header className="setup-panel-heading">
        <h2 id="report-fix-title">{insert ? "Add this one line" : "Change this one line"}</h2>
        <span>{edit.file}, line {edit.line}</span>
      </header>
      {!insert && <div className="report-edit report-edit-old"><span aria-label="Remove">−</span><code>{edit.original}</code></div>}
      <div className="report-edit report-edit-new">
        <span aria-label="Add">+</span>
        <code className="readme-fix-line">{edit.added}</code>
        <CopyReadmeLine line={edit.added} />
      </div>
      <div className="report-fix-instructions">
        <ol>
          <li>Copy the new line.</li>
          <li>{repository ? "Open the README on GitHub" : `Open ${edit.file}`} and {insert ? `insert it above line ${edit.line}` : `replace line ${edit.line}`}.</li>
          <li>{insert ? <>Check for <code>{edit.original}</code>, keep that line, then save.</> : "Check that the original line matches, then save."}</li>
        </ol>
        {repository && <a className="button secondary" href={`${repository}#readme`} target="_blank" rel="noopener noreferrer">Open on GitHub</a>}
      </div>
    </section>
  );
}
