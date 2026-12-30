import type { Report, Run, RunProgress, Step } from "./types";
import { statusLabel } from "./presentation";

type Evidence = Pick<Report, "baseline" | "verification" | "output"> & { diagnosis?: string | null };

export function lineRange([start, end]: Step["readmeLines"]) {
  return start === end ? String(start) : `${start}–${end}`;
}

export function stepText(step: Step) {
  return step.command ?? (step.kind === "HTTP_READINESS" ? "HTTP readiness check" : "Setup step");
}

export function durationLabel(elapsed?: number | null) {
  if (elapsed == null || !Number.isFinite(elapsed) || elapsed < 0) return "Unavailable";
  const seconds = Math.floor(elapsed / 1000);
  const minutes = Math.floor(seconds / 60);
  return minutes ? `${minutes} min ${seconds % 60} sec` : `${seconds} sec`;
}

export function checkHeading(progress: RunProgress, stopped: boolean) {
  if (stopped) return "Check stopped";
  const { phase, baseline, verification } = progress;
  if (phase === "PREPARING") return "Getting ready";
  if (phase === "DIAGNOSING") {
    const failed = baseline?.steps.find((step) => step.position === baseline.firstFailurePosition);
    return failed ? `Finding a fix for line ${lineRange(failed.readmeLines)}` : "Finding a fix";
  }
  const run = phase === "VERIFICATION" ? verification : baseline;
  const label = phase === "VERIFICATION" ? "Second try" : "First try";
  const current = run?.steps.find(({ status }) => status === "STARTING" || status === "RUNNING");
  return run && current ? `${label}, step ${current.position} of ${run.steps.length}` : label;
}

export function attemptLabel(run: Run | null) {
  if (!run) return "Not run";
  if (run.firstFailurePosition !== null && run.status === "FAILED") {
    return `Failed at step ${run.firstFailurePosition} of ${run.steps.length}`;
  }
  if (run.status !== "PASSED") return statusLabel(run.status);
  return `${run.steps.filter(({ status }) => status === "PASSED").length} of ${run.steps.length} passed`;
}

export type LogEntry = {
  id: string;
  time: string | null;
  text: string;
  tone: "pass" | "fail" | "command" | "output" | "attempt" | "fix";
  running?: boolean;
};

export function trimLeadingBlankLines(text: string) {
  return text.replace(/^(?:[^\S\r\n]*(?:\r\n|\r|\n))+/, "");
}

export function setupLog({ baseline, verification, output, diagnosis }: Evidence) {
  const chunks = new Map<string, string[]>();
  for (const chunk of output) {
    const id = `${chunk.attempt}-${chunk.stepPosition}`;
    const parts = chunks.get(id) ?? [];
    parts.push(chunk.text);
    chunks.set(id, parts);
  }

  const log: LogEntry[] = [];
  for (const run of [baseline, verification]) {
    if (!run) continue;
    if (run.startedAt) log.push({
      id: run.attempt,
      time: run.startedAt,
      text: run.attempt === "BASELINE" ? "First try, clean sandbox" : "Second try, new clean sandbox",
      tone: "attempt",
    });
    for (const step of run.steps) {
      const id = `${run.attempt}-${step.position}`;
      const outputText = trimLeadingBlankLines(chunks.get(id)?.join("") ?? "").trimEnd();
      const ran = step.startedAt || step.finishedAt || outputText || step.status === "RUNNING";
      if (!ran) continue;
      const command = `$ ${stepText(step)}`;
      log.push({
        id,
        time: step.startedAt,
        text: step.status === "STARTING" && !outputText ? `Launch requested for ${stepText(step)}` : command,
        tone: "command",
        running: run.status === "RUNNING" && step.status === "RUNNING" && !step.finishedAt,
      });
      const text = outputText.startsWith(command + "\n")
        ? trimLeadingBlankLines(outputText.slice(command.length + 1))
        : outputText;
      if (text && text !== command) log.push({ id: `${id}-output`, time: null, text, tone: "output" });
      if (step.outputTruncated) log.push({ id: `${id}-truncated`, time: null, text: "Output truncated.", tone: "output" });
      if (step.finishedAt || step.status === "PASSED" || step.status === "FAILED") {
        const tone = step.status === "PASSED" ? "pass" : "fail";
        const status = step.status === "FAILED" ? `Failed on README line ${lineRange(step.readmeLines)}` : statusLabel(step.status);
        log.push({ id: `${id}-status`, time: step.finishedAt, text: `${tone === "pass" ? "✓" : "×"} ${status}`, tone });
      }
    }
    if (run === baseline && diagnosis) log.push({ id: "diagnosis", time: null, text: diagnosis, tone: "fix" });
  }
  return log;
}
