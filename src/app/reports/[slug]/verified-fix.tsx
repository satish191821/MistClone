import { normalizeRepositoryUrl } from "../../../lib/presentation";
import type { ReadmeEdit } from "../../../lib/report-evidence";
import { CommandText } from "../../command-text";
import { CopyReadmeLine } from "./copy-readme-line";

export function VerifiedFix({ edit, repositoryUrl, sample }: {
  edit: ReadmeEdit;
  repositoryUrl: string;
  sample: boolean;
}) {
  const repository = sample ? null : normalizeRepositoryUrl(repositoryUrl);
  return (
    <section className="report-fix" aria-labelledby="report-fix-title">
      <h3 id="report-fix-title">How to apply the fix</h3>
      <ol>
        <li>
          <strong>Copy the new line.</strong>
          <pre className="readme-fix-line"><code><CommandText command={edit.added} /></code></pre>
          <CopyReadmeLine line={edit.added} />
        </li>
        <li>
          <strong>Open the README on GitHub.</strong>
          {repository ? (
            <>
              <p><a className="button secondary" href={`${repository}#readme`} target="_blank" rel="noopener noreferrer">Open README on GitHub <span aria-hidden="true">↗</span></a></p>
              <p>GitHub shows the current README. Check that the original line still matches before saving.</p>
            </>
          ) : <p>{sample ? "This sample uses a fictional repository. Real reports link to the README on GitHub." : "Open the repository’s README from its GitHub page."}</p>}
        </li>
        <li>
          <strong>{edit.kind === "insert" ? "Insert the new line and save." : "Replace the old line and save."}</strong>
          <p>
            {edit.kind === "insert" ? "Add the copied line directly above " : "Paste the copied line in place of "}
            <code><CommandText command={edit.original} /></code> at line {edit.line} of <code>{edit.file}</code>.
            {edit.kind === "insert" && " Keep the existing line."}
          </p>
        </li>
      </ol>
    </section>
  );
}
