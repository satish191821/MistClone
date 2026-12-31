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
    <>
      <p>{insert ? `Insert the highlighted command above line ${edit.line}` : `Replace line ${edit.line} with the highlighted command`} in {edit.file}. Save the README, then run the check again.</p>
      <div className="result-actions">
        <CopyReadmeLine line={edit.added} />
        {repository && <a className="button secondary" href={`${repository}#readme`}>Open README</a>}
      </div>
    </>
  );
}
