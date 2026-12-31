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
  const commandFor = (lines: [number, number]) => selection.commands?.find(item => item.lines[0] === lines[0])?.command;
  return (
    <details className="setup-disclosure" open={!collapsed}>
      <summary>{selection.method === "ai" ? `AI picked ${picked.length} of ${total} commands` : `Checking ${picked.length} of ${total} setup commands`}</summary>
      <div className="setup-selection-commands" aria-label="Commands selected for this check">
        {picked.map(lines => <div className="setup-selection-command picked" key={`picked-${lines[0]}`}>
          <span aria-hidden="true">✓</span><code>{commandFor(lines) ?? `README lines ${lineRange(lines)}`}</code>
        </div>)}
        {omitted.map(({ lines, reason }) => <div className="setup-selection-command omitted" key={`omitted-${lines[0]}`}>
          <span aria-hidden="true">–</span><code>{commandFor(lines) ?? `README lines ${lineRange(lines)}`}</code><small>{reasons[reason]}</small>
        </div>)}
      </div>
      <p className="setup-selection-note">{passed ? "Only the selected README commands passed." : "This check covers only the selected README commands."}</p>
    </details>
  );
}
