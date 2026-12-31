import "server-only";
import { createHmac } from "node:crypto";
import { isIP } from "node:net";
import { createClient } from "@supabase/supabase-js";
import { prepareRepository, UnsupportedRepositoryError, type CheckedSetup } from "./github-repository";
import { observeSandboxStep, provisionSandbox, startSandboxStep, stopSandbox } from "./sandbox-runner";
import { advanceRun, toProgress, toReport, type RunState, type StateStore } from "./run-state";
import { createRepairService } from "./repair-service";

type Admission = { runKey: string } | { conflict: true } | { retryAfter: number; limit: "visitor" | "site" };
type PrecheckAdmission = { allowed: true } | { runKey: string } | { conflict: true }
  | { retryAfter: number; limit: "precheck" };
const capabilityPattern = /^[A-Za-z0-9_-]{32,96}$/;

function supabaseSecret() {
  const secret = process.env.SUPABASE_SECRET_KEY;
  if (!secret) throw new Error("Run storage is unavailable");
  return secret;
}

async function rpc<T>(name: string, args: Record<string, unknown>, signal = AbortSignal.timeout(6000)) {
  const url = process.env.SUPABASE_URL;
  if (!url) throw new Error("Run storage is unavailable");
  const client = createClient(url, supabaseSecret(), {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: { fetch: (input, init) => fetch(input, { ...init, cache: "no-store", redirect: "error" }) },
  });
  const { data, error } = await client.rpc(name, args).abortSignal(signal);
  if (error) throw new Error("Run storage request failed");
  return data as T;
}

const store: StateStore = {
  claim: (runKey, owner, signal) => rpc<RunState | null>("mc_claim", { p_run_key: runKey, p_owner: owner }, signal),
  save: (state, owner, release, signal) => rpc<boolean>("mc_save", {
    p_run_key: state.runKey, p_owner: owner, p_generation: state.leaseGeneration, p_state: state, p_release: release,
  }, signal),
};

function clientAddress(request: Request) {
  if (process.env.NODE_ENV === "development" && new URL(request.url).hostname === "localhost") return "127.0.0.1";
  if (process.env.NODE_ENV === "development" && new URL(request.url).hostname === "127.0.0.1") return "127.0.0.1";
  if (process.env.VERCEL !== "1") return null;
  const value = request.headers.get("x-forwarded-for")?.trim() ?? "";
  switch (isIP(value)) {
    case 4: return value;
    case 6: return new URL("http://[" + value + "]").hostname;
    default: return null;
  }
}

function submissionArgs(request: Request, repositoryUrl: string, submissionKey: string) {
  const address = clientAddress(request);
  if (!address) return null;
  const visitorKey = createHmac("sha256", supabaseSecret()).update("mistclone:visitor:v1\0" + address).digest("hex");
  return {
    p_repository_url: repositoryUrl, p_submission_key: submissionKey, p_visitor_key: visitorKey,
  };
}

export async function beginPrecheck(request: Request, repositoryUrl: string, submissionKey: string) {
  const args = submissionArgs(request, repositoryUrl, submissionKey);
  return args ? rpc<PrecheckAdmission>("mc_begin_precheck", args) : null;
}

export async function admitRun(request: Request, repositoryUrl: string, submissionKey: string, checked: CheckedSetup) {
  const args = submissionArgs(request, repositoryUrl, submissionKey);
  return args ? rpc<Admission>("mc_admit_checked_run", {
    ...args, p_commit_sha: checked.sha, p_setup_selection: checked.selection ?? null,
    p_model_usage: checked.usage ? [checked.usage] : null,
  }) : null;
}

export async function readRunProgress(runKey: string, after = 0) {
  if (!capabilityPattern.test(runKey)) return null;
  const state = await rpc<RunState | null>("mc_read", { p_run_key: runKey });
  return state ? toProgress(state, after) : null;
}

export async function readPublishedReport(slug: string) {
  if (!capabilityPattern.test(slug)) return null;
  const state = await rpc<RunState | null>("mc_read", { p_slug: slug });
  return state ? toReport(state) : null;
}

export async function requestRunProgress(runKey: string) {
  if (!capabilityPattern.test(runKey)) return false;
  const key = process.env.OPENAI_API_KEY;
  await advanceRun(runKey, store, {
    prepare: (url, signal, classify, pin) => prepareRepository(url, signal, fetch, classify, pin),
    provision: provisionSandbox,
    start: startSandboxStep,
    observe: observeSandboxStep,
    stop: stopSandbox,
    isUnsupported: (error): error is UnsupportedRepositoryError => error instanceof UnsupportedRepositoryError,
    ...(key && createRepairService(key)),
  });
  return true;
}

export async function cancelRun(runKey: string) {
  if (!capabilityPattern.test(runKey)) return false;
  return rpc<boolean>("mc_cancel", { p_run_key: runKey });
}
