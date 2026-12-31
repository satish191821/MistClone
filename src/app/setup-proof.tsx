import type { Run, Step } from "../lib/types";
import { lineRange, stepSeconds, stepText } from "../lib/check-display";
import { statusLabel } from "../lib/presentation";
import { Command } from "./command-text";

const marks: Record<Step["status"], string> = {
  PENDING: "○", STARTING: "◌", RUNNING: "◌", PASSED: "✓", FAILED: "×",
  BLOCKED: "×", TIMED_OUT: "×", INCOMPLETE: "×", SKIPPED: "–", UNRUN: "–",
};

type Row = { first?: Step; second?: Step; replaced?: boolean };

function proofRows(first: Step[], second: Step[]): Row[] {
  const rows: Row[] = [];
  let index = 0;
  let alignedInsertion = false;
  const sameCommand = (a: Step, b?: Step) => Boolean(b && a.command === b.command && a.kind === b.kind
    && a.readinessEndpoint === b.readinessEndpoint);

  for (const step of first) {
    const replay = second[index];
    const next = second[index + 1];
    // A prerequisite occupies its own row. Align subsequent commands with their earlier counterparts.
    if (!alignedInsertion && second.length === first.length + 1 && replay && !sameCommand(step, replay)
      && sameCommand(step, next) && next.readmeLines[0] === step.readmeLines[0] + 1) {
      rows.push({ second: replay });
      alignedInsertion = true;
      index += 1;
    }
    const match = second[index++];
    if (!match || sameCommand(step, match)) rows.push({ first: step, second: match });
    else rows.push({ first: step, replaced: step.readmeLines[0] === match.readmeLines[0] }, { second: match });
  }
  return [...rows, ...second.slice(index).map((step) => ({ second: step }))];
}

function Mark({ step, attempt, onStep }: {
  step?: Step;
  attempt: Run["attempt"];
  onStep?: (id: string) => void;
}) {
  if (!step) return null;
  const label = `${attempt === "BASELINE" ? "First try" : "Second try"} ${statusLabel(step.status).toLowerCase()}`;
  const className = `proof-mark mark-${step.status.toLowerCase()}`;
  const id = `${attempt}-${step.position}`;
  const hasLog = step.startedAt || step.finishedAt || step.status === "RUNNING";
  return onStep && hasLog
    ? <button type="button" className={className} aria-label={label} onClick={() => onStep(id)}>{marks[step.status]}</button>
    : <span className={className} role="img" aria-label={label}>{marks[step.status]}</span>;
}

export function SetupProof({ baseline, verification, waiting = false, onStep, view = "compare" }: {
  baseline: Run | null;
  verification: Run | null;
  waiting?: boolean;
  onStep?: (id: string) => void;
  view?: "compare" | "plan" | "attempt";
}) {
  const rows = proofRows(baseline?.steps ?? [], verification?.steps ?? []);
  if (!rows.length) return <p className="setup-empty">{waiting ? "Waiting for README setup steps." : "No README setup steps were recorded."}</p>;

  return (
    <table className="setup-proof" aria-label="README setup steps">
      <thead><tr><th scope="col">Line</th><th scope="col">Setup step</th>
        {view === "compare" && <><th scope="col">1st try</th>{verification && <th scope="col">2nd try</th>}</>}
        {view === "attempt" && <><th scope="col">Result</th><th scope="col">Seconds</th></>}
      </tr></thead>
      <tbody>
        {rows.map(({ first, second, replaced }) => {
          const step = (first ?? second)!;
          const originalLine = first && lineRange(first.readmeLines);
          const replayLine = second && lineRange(second.readmeLines);
          const location = originalLine && replayLine && originalLine !== replayLine
            ? <span title="First try → second try">{originalLine} → {replayLine}</span> : originalLine ?? replayLine;
          const tone = view === "plan" ? "" : first?.status === "FAILED" ? "proof-failed" : !first ? "proof-added" : "";
          const className = replaced ? `${tone} proof-removed`.trim() : tone;
          return (
            <tr className={className} key={`${first?.position ?? ""}:${second?.position ?? ""}`}>
              <td>{location}</td>
              <th scope="row">{step.command ? <Command command={step.command} change={view === "compare" ? !first ? "added" : replaced ? "removed" : undefined : undefined} /> : stepText(step)}</th>
              {view !== "plan" && <td><Mark step={first} attempt={baseline?.attempt ?? "BASELINE"} onStep={onStep} /></td>}
              {view === "compare" && verification && <td><Mark step={second} attempt="VERIFICATION" onStep={onStep} /></td>}
              {view === "attempt" && <td>{stepSeconds(step) ?? "–"}</td>}
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
