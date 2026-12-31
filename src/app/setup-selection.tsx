import { lineRange } from "../lib/check-display";
import type { SetupOmission, SetupSelection as Selection } from "../lib/types";

const reasons: Record<SetupOmission, string> = {
  optional: "Optional step",
  deployment: "Deployment or publishing",
  credentials: "Needs keys or credentials",
  alternative: "Alternative setup",
  checkout: "MistClone already checks out the repository",
  example: "Usage example",
  outside_setup: "Outside the selected setup",
  no_address: "App server not tested; the README gives no supported address.",
  ambiguous_address: "Server was not started because the README gives multiple local HTTP addresses",
};

export function SetupSelection({ selection, passed, collapsed = false }: { selection: Selection; passed: boolean; collapsed?: boolean }) {
  const { picked, omitted } = selection;
  const total = picked.length + omitted.length;
  return (
    <details className="setup-disclosure" open={!collapsed}>
      <summary>{selection.method === "ai" ? `AI picked ${picked.length} of ${total} commands` : `Checking ${picked.length} of ${total} setup commands`}</summary>
      <p>{passed ? "Only the selected README commands passed." : "This check covers only the selected README commands."}</p>
      <p>Selected README lines {picked.map(lineRange).join(", ")}.</p>
      {omitted.length > 0 && <>
        <p>Left out</p>
        <ul>{omitted.map(({ lines, reason }) => <li key={lines[0]}>README {lines[0] === lines[1] ? "line" : "lines"} {lineRange(lines)} · {reasons[reason]}</li>)}</ul>
      </>}
    </details>
  );
}
