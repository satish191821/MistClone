import { randomUUID } from "node:crypto";
import type { Report, Run, RunProgress, Step } from "../types";
import type { prepareRepository } from "./github-repository";
import { appendOutput, sanitizeText, setupOutcome, type StoredOutput } from "./run-evidence";
import type {
  Launch,
  SandboxLocation,
  observeSandboxStep,
  provisionSandbox,
  startSandboxStep,
  stopSandbox,
} from "./sandbox-runner";

export type RunState = {
  runKey: string;
  slug: string;
  repositoryUrl: string;
  commitSha: string | null;
  phase: "PREPARING" | "BASELINE" | "COMPLETE";
  createdAt: string;
  expiresAt: string;
  verdict: Report["verdict"] | null;
  message: string | null;
  leaseGeneration: number;
  cancelRequested: boolean;
  baseline: Run | null;
  output: StoredOutput[];
  provisioningName: string | null;
  sandbox: SandboxLocation | null;
  launch: Launch | null;
};

export type StateStore = {
  claim: (runKey: string, owner: string, signal: AbortSignal) => Promise<RunState | null>;
  save: (state: RunState, owner: string, release: boolean, signal: AbortSignal) => Promise<boolean>;
};
export type Unsupported = Error & { commitSha?: string | null };
export type Runner = {
  prepare: typeof prepareRepository;
  provision: typeof provisionSandbox;
  start: typeof startSandboxStep;
  observe: typeof observeSandboxStep;
  stop: typeof stopSandbox;
  isUnsupported: (error: unknown) => error is Unsupported;
};

const attemptOutputLimit = 256 * 1024;
const stepOutputLimit = 64 * 1024;

function finish(state: RunState, status: Run["status"], verdict: Report["verdict"], message: string | null, now: string) {
  state.phase = "COMPLETE";
  state.verdict = verdict;
  state.message = message;
  state.launch = null;
  if (state.baseline) {
    state.baseline.status = status;
    state.baseline.finishedAt = now;
    for (const step of state.baseline.steps) {
      if (step.status === "PENDING") step.status = "UNRUN";
      if (step.status === "RUNNING" || step.status === "STARTING") {
        step.status = "INCOMPLETE";
        step.finishedAt = now;
        step.message = message;
      }
    }
  }
}

function asSteps(prepared: Awaited<ReturnType<Runner["prepare"]>>): Step[] {
  return prepared.steps.map((step, index) => ({
    position: index + 1,
    readmeLines: step.readmeLines,
    command: sanitizeText(step.command),
    kind: step.kind,
    required: true,
    status: "PENDING",
    startedAt: null,
    finishedAt: null,
    exitCode: null,
    readinessEndpoint: step.readinessEndpoint ? sanitizeText(step.readinessEndpoint) : null,
    httpStatus: null,
    outputTruncated: false,
    message: null,
  }));
}

export async function advanceRun(
  runKey: string, store: StateStore, runner: Runner, clock = Date.now,
) {
  const owner = randomUUID();
  const saveSignal = AbortSignal.timeout(29_000);
  const signal = AbortSignal.timeout(23_000);
  const state = await store.claim(runKey, owner, signal);
  if (!state) return;
  const now = () => new Date(clock()).toISOString();
  const save = (release = true) => store.save(state, owner, release, saveSignal);
  let justProvisioned = false;
  try {
    if (state.cancelRequested) {
      finish(state, "CANCELLED", "UNVERIFIED", "The run was cancelled.", now());
    } else if (!state.baseline) {
      if (state.provisioningName || clock() >= Date.parse(state.createdAt) + 60_000) {
        finish(state, "INCOMPLETE", "UNVERIFIED", "The sandbox setup did not complete in time.", now());
      } else {
        const prepSignal = AbortSignal.any([signal, AbortSignal.timeout(Date.parse(state.createdAt) + 60_000 - clock())]);
        const prepared = await runner.prepare(state.repositoryUrl, prepSignal);
        state.commitSha = prepared.sha;
        state.provisioningName = "mistclone-" + randomUUID();
        if (!await save(false)) return;
        const { location, profile } = await runner.provision(state.provisioningName, prepared, prepSignal);
        justProvisioned = true;
        state.sandbox = location;
        state.phase = "BASELINE";
        state.baseline = {
          attempt: "BASELINE",
          commitSha: prepared.sha,
          profile,
          status: "RUNNING",
          steps: asSteps(prepared),
          firstFailurePosition: null,
          startedAt: now(),
          finishedAt: null,
        };
      }
    } else {
      await advanceStep(state, runner, () => save(false), signal, clock);
    }
  } catch (error) {
    if (runner.isUnsupported(error)) {
      state.commitSha ??= error.commitSha ?? null;
      finish(state, "BLOCKED", "NOT_SUPPORTED", sanitizeText(error.message), now());
    } else if (!state.baseline && (state.provisioningName || clock() >= Date.parse(state.createdAt) + 60_000)) {
      finish(state, "INCOMPLETE", "UNVERIFIED", "MistClone could not prepare the sandbox or confirm its isolation.", now());
    } else if (state.baseline && state.launch) {
      // A lost launch or read can be reconciled by the next progress request.
      if (clock() >= Date.parse(state.launch.deadlineAt) + 4000) {
        finish(state, "INCOMPLETE", "UNVERIFIED", "The sandbox stopped responding before its result could be saved.", now());
      }
    }
  }
  let saved = false;
  try {
    saved = await save();
  } finally {
    if (state.sandbox && (state.phase === "COMPLETE" || (justProvisioned && !saved))) {
      await runner.stop(state.sandbox, AbortSignal.timeout(3000)).catch(() => {});
    }
  }
}

async function advanceStep(
  state: RunState, runner: Runner, saveIntent: () => Promise<boolean>, signal: AbortSignal, clock: () => number,
) {
  const baseline = state.baseline;
  const sandbox = state.sandbox;
  if (!baseline || !sandbox) return;
  const now = () => new Date(clock()).toISOString();
  if (clock() >= Date.parse(sandbox.expiresAt)) {
    finish(state, "INCOMPLETE", "UNVERIFIED", "The sandbox expired before the setup completed.", now());
    return;
  }
  if (state.launch) {
    const launch = state.launch;
    const step = baseline.steps[launch.position - 1];
    const { output, result } = await runner.observe(sandbox, launch, signal);
    state.output = appendOutput(state.output, launch.position, output, Boolean(result), result?.truncated ?? false);
    if (!result && clock() < Date.parse(launch.deadlineAt) + 4000) return;
    const evidence = result ?? { state: "TIMED_OUT", exitCode: null, httpStatus: null, truncated: false };
    const outcome = !result && !launch.commandId
      ? { status: "INCOMPLETE" as const, message: "A detached command launch could not be confirmed." }
      : setupOutcome(step, evidence, output.toString("utf8"));
    Object.assign(step, outcome, {
      finishedAt: now(),
      exitCode: evidence.exitCode,
      httpStatus: evidence.httpStatus,
      outputTruncated: evidence.truncated,
    });
    state.launch = null;
    if (outcome.status === "FAILED") baseline.firstFailurePosition = step.position;
    if (outcome.status === "FAILED" || outcome.status === "BLOCKED" || outcome.status === "TIMED_OUT" || outcome.status === "INCOMPLETE") {
      finish(state, outcome.status, outcome.status === "BLOCKED" ? "NOT_SUPPORTED" : "UNVERIFIED", outcome.message, now());
    } else if (baseline.steps.every(({ status }) => status === "PASSED")) {
      finish(state, "PASSED", "PASSED", null, now());
    }
    return;
  }

  const step = baseline.steps.find(({ status }) => status === "PENDING");
  if (!step) return;
  if (step.kind === "HTTP_READINESS" && !step.readinessEndpoint) {
    step.status = "INCOMPLETE";
    step.message = "The README does not specify a supported loopback HTTP endpoint.";
    step.finishedAt = now();
    finish(state, "INCOMPLETE", "UNVERIFIED", step.message, now());
    return;
  }
  const deadline = Math.min(Date.parse(sandbox.expiresAt), clock() + (step.kind === "HTTP_READINESS" ? 60_000 : 300_000));
  const launch: Launch = { position: step.position, id: randomUUID(), commandId: null, deadlineAt: new Date(deadline).toISOString() };
  state.launch = launch;
  step.status = "STARTING";
  step.startedAt = now();
  if (!await saveIntent()) return;
  const usedBytes = state.output.reduce((total, chunk) => total + chunk.sourceEnd - chunk.sourceStart, 0);
  const outputLimit = Math.max(0, Math.min(stepOutputLimit, attemptOutputLimit - usedBytes));
  launch.commandId = await runner.start(sandbox, launch, outputLimit, signal);
  step.status = "RUNNING";
}

function publicOutput(output: StoredOutput[], after: number) {
  return output.filter(({ cursor }) => cursor > after).map(({ cursor, attempt, stepPosition, text }) => ({
    cursor, attempt, stepPosition, text,
  }));
}

export function toProgress(state: RunState, after: number): RunProgress {
  return {
    phase: state.phase,
    repositoryUrl: state.repositoryUrl,
    commitSha: state.commitSha,
    baseline: state.baseline,
    verification: null,
    output: publicOutput(state.output, after),
    nextCursor: state.output.at(-1)?.cursor ?? 0,
    reportUrl: state.phase === "COMPLETE" ? "/reports/" + state.slug : null,
    message: state.message,
    verdict: state.verdict,
  };
}

export function toReport(state: RunState): Report | null {
  if (state.phase !== "COMPLETE" || !state.verdict) return null;
  return {
    slug: state.slug,
    repositoryUrl: state.repositoryUrl,
    commitSha: state.commitSha,
    baseline: state.baseline,
    verification: null,
    diagnosis: null,
    readmeDiff: null,
    output: publicOutput(state.output, 0),
    verdict: state.verdict,
    message: state.message,
    createdAt: state.createdAt,
    expiresAt: state.expiresAt,
  };
}
