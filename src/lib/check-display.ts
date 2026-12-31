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

type StageStatus = "Done" | "Running" | "Failed" | "Waiting" | "Not needed";
export type CheckStage = {
  id: string;
  name: string;
  status: StageStatus;
  detail: string;
  time?: string | null;
};

export function firstFailure(run: Run | null) {
  return run?.steps.find((step) => step.position === run.firstFailurePosition && step.status === "FAILED");
}

export function firstStepError(output: string | undefined) {
  return output?.split(/\r?\n/).map((line) => line.trim()).find((line) => {
    if (/^npm (?:error|ERR!)\s*(?:$|code\b|path\b|command (?:failed|sh)\b|A complete log\b)/i.test(line)) return false;
    return /^(?:npm (?:error|ERR!)\s+|\w*Error(?:\s+\[[^\]]+\])?:|fatal:|FAIL\b)|\berror TS\d+:|\b(?:command )?not found$|\berror(?::| (?:in|at)\b)/i.test(line);
  });
}

export function failureReason(step: Step, run: Run, output: RunProgress["output"], diagnosis?: string | null, diagnosing = false) {
  if (diagnosis?.trim()) return diagnosis;
  if (diagnosing) return "This command failed. Looking for the reason.";
  const error = output.filter((chunk) => chunk.attempt === run.attempt && chunk.stepPosition === step.position)
    .map(({ text }) => text).join("");
  const script = /^(?:npm error|npm ERR!) Missing script: "([\w:-]+)"\s*$/im.exec(error)?.[1]
    ?? /^Missing script: ([\w:-]+)$/.exec(step.message ?? "")?.[1];
  return script ? `npm could not find the ${script} script.` : step.message
    ?? (step.exitCode !== null ? `The command exited with code ${step.exitCode}.` : "No cause was recorded.");
}

export function stepSeconds(step: Step) {
  if (!step.startedAt || !step.finishedAt) return null;
  const elapsed = Date.parse(step.finishedAt) - Date.parse(step.startedAt);
  if (!Number.isFinite(elapsed) || elapsed < 0) return null;
  if (elapsed > 0 && elapsed < 10) return "<0.01";
  return String(Number((elapsed / 1000).toFixed(2)));
}

function modelDetail(progress: RunProgress, model: "gpt-6-luna" | "gpt-6.2-sol") {
  const usage = progress.modelUsage?.find((entry) => entry.model === model);
  if (!usage) return null;
  const cost = usage.costUsd.toFixed(9).replace(/0+$/, "").replace(/\.$/, ".00");
  return `${usage.model}, ${usage.inputTokens} input + ${usage.outputTokens} output tokens, est. $${cost}`;
}

function sandboxDetail(run: Run, baseline: Run | null) {
  const sameCommit = run.attempt === "VERIFICATION" && run.commitSha === baseline?.commitSha;
  const network = run.profile.networkPolicyId === "npm-registry-only-v1" ? " · npm registry downloads only" : "";
  const sandbox = run.startedAt ? run.attempt === "VERIFICATION" ? "New clean sandbox" : "Clean sandbox" : "Sandbox";
  return `${sandbox} · ${sameCommit ? "same version" : "version"} ${run.commitSha.slice(0, 7)}${network}`;
}

export function checkStages(progress: RunProgress, stopped = false): CheckStage[] {
  const { phase, baseline, verification, commitSha, readmeDiff, reportUrl } = progress;
  const terminal = stopped || phase === "COMPLETE";
  const pending = terminal ? "Not needed" : "Waiting";
  const interrupted = terminal ? "Failed" : "Running";
  const readmeReady = Boolean(baseline || progress.preparingSandbox);
  const reading = Boolean(commitSha);
  const diagnosing = phase === "DIAGNOSING" || progress.diagnosisReached || progress.diagnosisStarted || progress.diagnosis;
  const sandboxStatus = (run: Run | null, preparing: boolean) => {
    if (run?.status === "PASSED") return "Done";
    if (run && run.status !== "QUEUED" && run.status !== "RUNNING") return "Failed";
    return run || preparing ? interrupted : pending;
  };
  const classification = modelDetail(progress, "gpt-6-luna");
  const diagnosisUsage = modelDetail(progress, "gpt-6.2-sol");
  const setupCount = baseline?.steps.length ?? 0;

  const stages: CheckStage[] = [
    {
      id: "repo", name: "Get repo", status: reading ? "Done" : interrupted,
      detail: commitSha ? `Pinned GitHub version ${commitSha.slice(0, 7)}`
        : terminal ? "No pinned GitHub version saved" : "Finding the public repository and its version",
    },
    {
      id: "readme", name: "Read README", status: readmeReady ? "Done" : reading ? interrupted : pending,
      detail: [
        setupCount ? `Found ${setupCount} required setup ${setupCount === 1 ? "step" : "steps"}`
          : readmeReady || progress.setupSelection ? "Setup plan found" : terminal ? "No setup plan saved" : "Checking the pinned project for README setup steps",
        classification,
      ].filter(Boolean).join(" · "),
    },
    {
      id: "sandbox-1", name: "Sandbox 1", status: sandboxStatus(baseline, Boolean(progress.preparingSandbox)),
      detail: baseline ? sandboxDetail(baseline, null)
        : terminal ? "No first sandbox run saved" : "Preparing a clean sandbox for the original README",
      time: baseline?.startedAt,
    },
    {
      id: "ai-fix", name: "AI fix",
      status: readmeDiff || verification ? "Done" : diagnosing ? interrupted : pending,
      detail: diagnosisUsage ?? (readmeDiff ? "README edit saved" : progress.diagnosisModel
        ? `${progress.diagnosisModel} · usage unavailable`
        : terminal ? "No supported README fix saved" : "Looking for a README fix"),
    },
    {
      id: "sandbox-2", name: "Sandbox 2",
      status: sandboxStatus(verification, phase === "VERIFICATION" || Boolean(readmeDiff)),
      detail: verification ? sandboxDetail(verification, baseline)
        : terminal ? "No second sandbox run saved" : "Preparing a fresh sandbox for the README edit",
      time: verification?.startedAt,
    },
    {
      id: "report", name: "Report",
      status: reportUrl ? "Done" : stopped ? "Not needed" : terminal ? "Failed" : "Waiting",
      detail: reportUrl ? "Shareable report ready" : "No report available",
    },
  ];
  return stages.map((stage) => stage.status === "Not needed" ? { ...stage, detail: "Step not reached" } : stage);
}

export function trimLeadingBlankLines(text: string) {
  return text.replace(/^(?:[^\S\r\n]*(?:\r\n|\r|\n))+/, "");
}

export function setupLog({ baseline, verification, output, diagnosis }: Evidence, stages?: CheckStage[]) {
  const chunks = new Map<string, string[]>();
  for (const chunk of output) {
    const id = `${chunk.attempt}-${chunk.stepPosition}`;
    const parts = chunks.get(id) ?? [];
    parts.push(chunk.text);
    chunks.set(id, parts);
  }

  const log: LogEntry[] = [];
  function addStage(id: string) {
    const stage = stages?.find((item) => item.id === id);
    if (stage && stage.status !== "Waiting") log.push({
      id: stage.id,
      time: stage.time ?? null,
      text: [`${stage.name} · ${stage.status}`, stage.detail].filter(Boolean).join(" · "),
      tone: stage.status === "Failed" ? "fail" : stage.status === "Not needed" ? "output" : "attempt",
    });
  }
  addStage("repo");
  addStage("readme");
  for (const [stage, run] of [["sandbox-1", baseline], ["sandbox-2", verification]] as const) {
    if (stage === "sandbox-2") {
      addStage("ai-fix");
      if (diagnosis) log.push({ id: "diagnosis", time: null, text: diagnosis, tone: "fix" });
    }
    addStage(stage);
    if (!run) continue;
    if (!stages && run.startedAt) log.push({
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
  }
  addStage("report");
  return log;
}
