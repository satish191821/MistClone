import { randomUUID } from "node:crypto";
import type { ModelUsage, Report, Run, RunProgress, RuntimeProfile, SetupSelection, Step } from "../types";
import type { PreparedRepository, RepositoryPin, SetupClassifier } from "./github-repository";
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
  phase: RunProgress["phase"];
  createdAt: string;
  expiresAt: string;
  verdict: Report["verdict"] | null;
  message: string | null;
  leaseGeneration: number;
  cancelRequested: boolean;
  baseline: Run | null;
  baselineSessionId?: string | null;
  verification?: Run | null;
  diagnosis?: string | null;
  certainty?: Report["certainty"];
  readmeDiff?: string | null;
  diagnosisStarted?: boolean;
  classificationStarted?: boolean;
  phaseStartedAt?: string | null;
  allowUnlabeledSetup?: boolean;
  setupSelection?: SetupSelection | null;
  modelUsage?: ModelUsage[];
  modelUsageIncomplete?: boolean;
  modelUsagePending?: boolean;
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
  prepare: (url: string, signal: AbortSignal, classify?: SetupClassifier, pin?: RepositoryPin) => Promise<PreparedRepository>;
  provision: typeof provisionSandbox;
  start: typeof startSandboxStep;
  observe: typeof observeSandboxStep;
  stop: typeof stopSandbox;
  isUnsupported: (error: unknown) => error is Unsupported;
  classify?: (readme: string, signal: AbortSignal) => Promise<{ accepted: boolean; usage: ModelUsage | null }>;
  diagnose?: (state: RunState, signal: AbortSignal) => Promise<{
    diagnosis: string; certainty: NonNullable<Report["certainty"]>; readmeDiff: string | null;
    usage: ModelUsage | null; usageIncomplete: boolean;
  }>;
  prepareVerification?: (state: RunState, signal: AbortSignal) => Promise<PreparedRepository>;
};

const attemptOutputLimit = 256 * 1024;
const stepOutputLimit = 64 * 1024;

function finish(state: RunState, status: Run["status"], verdict: Report["verdict"], message: string | null, now: string) {
  const run = state.phase === "VERIFICATION" ? state.verification : state.baseline;
  closeAttempt(run, status, message, now);
  Object.assign(state, { phase: "COMPLETE", verdict, message, launch: null });
}

function closeAttempt(run: Run | null | undefined, status: Run["status"], message: string | null, now: string) {
  if (run?.status === "RUNNING") {
    run.status = status;
    run.finishedAt = now;
    for (const step of run.steps) {
      if (step.status === "PENDING") step.status = "UNRUN";
      if (step.status === "RUNNING" || step.status === "STARTING") {
        step.status = "INCOMPLETE";
        step.finishedAt = now;
        step.message = message;
      }
    }
  }
}

function asSteps(prepared: PreparedRepository): Step[] {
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

function newAttempt(attempt: Run["attempt"], prepared: PreparedRepository, profile: RuntimeProfile, now: string): Run {
  return {
    attempt, commitSha: prepared.sha, profile, status: "RUNNING", steps: asSteps(prepared),
    firstFailurePosition: null, startedAt: now, finishedAt: null,
  };
}

function sameProfile(left: RuntimeProfile, right: RuntimeProfile) {
  return left.imageRevision === right.imageRevision && left.nodeVersion === right.nodeVersion
    && left.npmVersion === right.npmVersion && left.vcpus === right.vcpus && left.memoryMiB === right.memoryMiB
    && left.limitsId === right.limitsId && left.networkPolicyId === right.networkPolicyId;
}

function recordUsage(state: RunState, usage: ModelUsage | null) {
  if (usage) (state.modelUsage ??= []).push(usage);
  else state.modelUsageIncomplete = true;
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
  const originalSandbox = state.sandbox;
  const phaseDeadline = () => Date.parse(state.phaseStartedAt ?? state.createdAt) + 60_000;
  const phaseSignal = () => AbortSignal.any([signal, AbortSignal.timeout(Math.max(0, phaseDeadline() - clock()))]);
  try {
    if (state.cancelRequested) {
      finish(state, "CANCELLED", "UNVERIFIED", "The run was cancelled.", now());
    } else if (state.phase === "DIAGNOSING") {
      if (state.diagnosisStarted || !runner.diagnose || clock() >= phaseDeadline()) {
        if (state.diagnosisStarted) state.modelUsageIncomplete = true;
        finish(state, "FAILED", "UNVERIFIED", "The failure diagnosis could not be completed.", now());
      } else {
        state.diagnosisStarted = true;
        state.modelUsagePending = true;
        if (!await save(false)) return;
        const result = await runner.diagnose(state, phaseSignal());
        state.diagnosis = result.diagnosis;
        state.certainty = result.certainty;
        state.readmeDiff = !state.setupSelection && result.certainty === "likely" ? result.readmeDiff : null;
        if (result.usage || result.usageIncomplete) recordUsage(state, result.usage);
        state.modelUsagePending = false;
        if (state.readmeDiff) {
          state.phase = "VERIFICATION";
          state.phaseStartedAt = now();
          state.message = null;
        } else {
          finish(state, "FAILED", "UNVERIFIED", state.setupSelection
            ? "Verifying a README fix requires a complete setup plan."
            : "No supported README fix could be established.", now());
        }
      }
    } else if (state.phase === "VERIFICATION" && !state.verification) {
      const baseline = state.baseline;
      if (!baseline || !state.readmeDiff || !runner.prepareVerification || state.provisioningName || clock() >= phaseDeadline()) {
        finish(state, "INCOMPLETE", "UNVERIFIED", "The clean verification sandbox could not be prepared.", now());
      } else {
        const verificationSignal = phaseSignal();
        const prepared = await runner.prepareVerification(state, verificationSignal);
        if (prepared.sha !== baseline.commitSha || !prepared.readmeEdit || !prepared.steps.length) {
          throw new Error("Verification did not use the frozen edit and pinned commit.");
        }
        state.provisioningName = "mistclone-" + randomUUID();
        if (!await save(false)) return;
        const { location, profile } = await runner.provision(state.provisioningName, prepared, verificationSignal, baseline.profile);
        state.sandbox = location;
        justProvisioned = true;
        if (!state.baselineSessionId || location.sessionId === state.baselineSessionId || !sameProfile(baseline.profile, profile)) {
          finish(state, "INCOMPLETE", "UNVERIFIED", "The verification runtime did not match the baseline.", now());
        } else {
          state.verification = newAttempt("VERIFICATION", prepared, profile, now());
        }
      }
    } else if (!state.baseline) {
      if (state.provisioningName || clock() >= Date.parse(state.createdAt) + 60_000) {
        finish(state, "INCOMPLETE", "UNVERIFIED", "The sandbox setup did not complete in time.", now());
      } else {
        const prepSignal = AbortSignal.any([signal, AbortSignal.timeout(Date.parse(state.createdAt) + 60_000 - clock())]);
        const classifyReadme = runner.classify;
        const classify: SetupClassifier | undefined = !state.setupSelection && (classifyReadme || state.allowUnlabeledSetup) ? async (readme) => {
          if (state.allowUnlabeledSetup) return true;
          if (state.classificationStarted || !classifyReadme) return false;
          state.classificationStarted = true;
          state.modelUsagePending = true;
          if (!await save(false)) throw new Error("Classification lease ended.");
          const { accepted, usage } = await classifyReadme(readme, prepSignal);
          recordUsage(state, usage);
          state.modelUsagePending = false;
          // Preparation reads the same pinned README on retry. Save its classification before downloading the archive.
          state.allowUnlabeledSetup = accepted;
          if (!await save(false)) throw new Error("Classification lease ended.");
          return accepted;
        } : undefined;
        if (state.classificationStarted && !state.modelUsage?.length) state.modelUsageIncomplete = true;
        const prepared = await runner.prepare(state.repositoryUrl, prepSignal, classify, {
          sha: state.commitSha,
          ...(state.setupSelection && { setupSelection: state.setupSelection }),
          async onPinned(sha) {
            state.commitSha = sha;
            if (!await save(false)) throw new Error("Repository preparation lease ended.");
          },
        });
        state.commitSha = prepared.sha;
        state.modelUsage ??= [];
        state.allowUnlabeledSetup = prepared.allowUnlabeledSetup ?? false;
        state.provisioningName = "mistclone-" + randomUUID();
        if (!await save(false)) return;
        const { location, profile } = await runner.provision(state.provisioningName, prepared, prepSignal);
        justProvisioned = true;
        state.sandbox = location;
        state.baselineSessionId = location.sessionId;
        state.phase = "BASELINE";
        state.baseline = newAttempt("BASELINE", prepared, profile, now());
      }
    } else {
      await advanceStep(state, runner, () => save(false), signal, clock);
    }
  } catch (error) {
    if (state.phase === "DIAGNOSING") {
      state.modelUsageIncomplete = true;
      finish(state, "FAILED", "UNVERIFIED", "The failure diagnosis could not be completed.", now());
    } else if (state.phase === "VERIFICATION" && !state.verification) {
      finish(state, "INCOMPLETE", "UNVERIFIED", "The clean verification sandbox could not be prepared.", now());
    } else if (runner.isUnsupported(error)) {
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
    const stoppedLocation = state.phase === "DIAGNOSING" ? originalSandbox
      : state.phase === "COMPLETE" || (justProvisioned && !saved) ? state.sandbox : null;
    if (stoppedLocation) {
      await runner.stop(stoppedLocation, AbortSignal.timeout(3000)).catch(() => {});
    }
  }
}

async function advanceStep(
  state: RunState, runner: Runner, saveIntent: () => Promise<boolean>, signal: AbortSignal, clock: () => number,
) {
  const run = state.phase === "VERIFICATION" ? state.verification : state.baseline;
  const sandbox = state.sandbox;
  if (!run || !sandbox) return;
  const now = () => new Date(clock()).toISOString();
  if (clock() >= Date.parse(sandbox.expiresAt)) {
    finish(state, "INCOMPLETE", "UNVERIFIED", "The sandbox expired before the setup completed.", now());
    return;
  }
  if (state.launch) {
    const launch = state.launch;
    const step = run.steps[launch.position - 1];
    const { output, result } = await runner.observe(sandbox, launch, signal);
    state.output = appendOutput(state.output, launch.position, output, Boolean(result), result?.truncated ?? false, run.attempt);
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
    if (outcome.status === "FAILED") run.firstFailurePosition = step.position;
    if (run.attempt === "BASELINE" && outcome.status === "FAILED" && runner.diagnose) {
      closeAttempt(run, "FAILED", outcome.message, now());
      state.baselineSessionId = sandbox.sessionId;
      Object.assign(state, { phase: "DIAGNOSING", phaseStartedAt: now(), sandbox: null, provisioningName: null });
    } else if (outcome.status === "FAILED" || outcome.status === "BLOCKED" || outcome.status === "TIMED_OUT" || outcome.status === "INCOMPLETE") {
      const verdict = run.attempt === "BASELINE" && outcome.status === "BLOCKED" ? "NOT_SUPPORTED" : "UNVERIFIED";
      finish(state, outcome.status, verdict, outcome.message, now());
    } else if (run.steps.length > 0 && run.steps.every(({ status }) => status === "PASSED")) {
      finish(state, "PASSED", run.attempt === "BASELINE" ? "PASSED" : "VERIFIED_FIX", null, now());
    }
    return;
  }

  const step = run.steps.find(({ status }) => status === "PENDING");
  if (!step) {
    finish(state, "INCOMPLETE", "UNVERIFIED", "The required setup plan did not complete.", now());
    return;
  }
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
  const usedBytes = state.output.reduce((total, chunk) =>
    chunk.attempt === run.attempt ? total + chunk.sourceEnd - chunk.sourceStart : total, 0);
  const outputLimit = Math.max(0, Math.min(stepOutputLimit, attemptOutputLimit - usedBytes));
  launch.commandId = await runner.start(sandbox, launch, outputLimit, signal);
  step.status = "RUNNING";
}

function publicOutput(output: StoredOutput[], after: number) {
  return output.filter(({ cursor }) => cursor > after).map(({ cursor, attempt, stepPosition, text }) => ({
    cursor, attempt, stepPosition, text,
  }));
}

function publicCheckEvidence(state: RunState) {
  const modelUsage = state.modelUsage?.map(({ model, inputTokens, cachedInputTokens, cacheWriteTokens, outputTokens, costUsd }) => ({
    model, inputTokens, cachedInputTokens, cacheWriteTokens, outputTokens, costUsd,
  }));
  // A baseline timestamp cannot time a later diagnosis or failed sandbox preparation.
  const terminalRun = state.verification ?? (state.phaseStartedAt ? null : state.baseline);
  const finishedAt = state.phase === "COMPLETE" ? terminalRun?.finishedAt : null;
  const elapsed = finishedAt ? Date.parse(finishedAt) - Date.parse(state.createdAt) : NaN;
  return {
    ...(state.setupSelection && { setupSelection: state.setupSelection }),
    diagnosis: state.diagnosis ?? null,
    diagnosisStarted: Boolean(state.diagnosisStarted),
    diagnosisModel: modelUsage?.some(({ model }) => model === "gpt-6.2-sol") ? "gpt-6.2-sol" as const : null,
    certainty: state.certainty ?? null,
    readmeDiff: state.readmeDiff ?? null,
    ...(modelUsage && { modelUsage }),
    ...((state.modelUsageIncomplete || state.modelUsagePending) && { modelUsageIncomplete: true }),
    elapsedMs: Number.isFinite(elapsed) && elapsed >= 0 ? elapsed : null,
  };
}

export function toProgress(state: RunState, after: number): RunProgress {
  return {
    phase: state.phase,
    repositoryUrl: state.repositoryUrl,
    commitSha: state.commitSha,
    baseline: state.baseline,
    verification: state.verification ?? null,
    output: publicOutput(state.output, after),
    nextCursor: state.output.at(-1)?.cursor ?? 0,
    reportUrl: state.phase === "COMPLETE" ? "/reports/" + state.slug : null,
    message: state.message,
    verdict: state.verdict,
    createdAt: state.createdAt,
    preparingSandbox: Boolean(state.provisioningName && !state.baseline),
    diagnosisReached: Boolean(state.phaseStartedAt && !state.readmeDiff && !state.verification),
    ...publicCheckEvidence(state),
  };
}

export function toReport(state: RunState): Report | null {
  if (state.phase !== "COMPLETE" || !state.verdict) return null;
  return {
    slug: state.slug,
    repositoryUrl: state.repositoryUrl,
    commitSha: state.commitSha,
    baseline: state.baseline,
    verification: state.verification ?? null,
    ...publicCheckEvidence(state),
    output: publicOutput(state.output, 0),
    verdict: state.verdict,
    message: state.message,
    createdAt: state.createdAt,
    expiresAt: state.expiresAt,
  };
}
