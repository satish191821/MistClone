import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { Sandbox, type Session } from "@vercel/sandbox";
import type { RuntimeProfile } from "../types";
import type { prepareRepository } from "./github-repository";

export const sandboxBudgetMs = 10 * 60_000;
export const stepOutputLimit = 64 * 1024;
export const attemptOutputLimit = 256 * 1024;
export const sandboxResources = { vcpus: 2 } as const;
export const sandboxLimitsId = "v2-stage-6.2";
const control = "/opt/mistclone";
const supervisor = control + "/supervisor.py";
const managedImage = "vercel/sandbox/universal:latest";

export type SandboxLocation = { name: string; sessionId: string; expiresAt: string };
export type Launch = { position: number; id: string; commandId: string | null; deadlineAt: string };
export type StepEvidence = {
  state: "PASSED" | "FAILED" | "TIMED_OUT" | "INCOMPLETE";
  exitCode: number | null;
  httpStatus: number | null;
  truncated: boolean;
};
export type SandboxObservation = { output: Buffer; result: StepEvidence | null };
type Prepared = Awaited<ReturnType<typeof prepareRepository>>;

async function sessionFor(location: SandboxLocation, signal: AbortSignal) {
  const sandbox = await Sandbox.get({ name: location.name, signal });
  const session = sandbox.currentSession();
  if (session.sessionId !== location.sessionId || session.status !== "running") {
    throw new Error("Original sandbox session unavailable");
  }
  return session;
}

async function runRoot(session: Session, cmd: string, args: string[], signal: AbortSignal) {
  const command = await session.runCommand({ cmd, args, sudo: true, signal });
  if (command.exitCode !== 0) throw new Error("Sandbox supervisor operation failed");
  return command;
}

export async function provisionSandbox(
  name: string, prepared: Prepared, signal: AbortSignal, previousProfile?: RuntimeProfile,
): Promise<{ location: SandboxLocation; profile: RuntimeProfile }> {
  if (previousProfile && !/@sha256:[a-f0-9]{64}$/.test(previousProfile.imageRevision)) {
    throw new Error("The baseline image digest is unavailable.");
  }
  const expiresAt = new Date(Date.now() + sandboxBudgetMs).toISOString();
  const sandbox = await Sandbox.create({
    name,
    image: previousProfile?.imageRevision ?? managedImage,
    persistent: false,
    ports: [],
    resources: sandboxResources,
    timeout: sandboxBudgetMs,
    networkPolicy: {
      allow: { "registry.npmjs.org": [] },
      subnets: {
        deny: [
          "0.0.0.0/8", "10.0.0.0/8", "100.64.0.0/10", "127.0.0.0/8",
          "169.254.0.0/16", "172.16.0.0/12", "192.168.0.0/16", "224.0.0.0/4",
        ],
      },
    },
    signal,
  });
  const session = sandbox.currentSession();
  try {
    const supervisorSource = await readFile(join(process.cwd(), "src/lib/server/sandbox-supervisor.py"));
    const plan = Buffer.from(JSON.stringify(prepared.steps));
    const edit = prepared.readmeEdit;
    await session.writeFiles([
      { path: "mistclone-supervisor.py", content: supervisorSource },
      { path: "mistclone-plan.json", content: plan },
      { path: "mistclone-source.tar.gz", content: prepared.archive },
      ...(edit ? [{ path: "mistclone-readme.json", content: Buffer.from(JSON.stringify(edit)) }] : []),
    ], { signal });
    await runRoot(session, "install", ["-d", "-m", "0700", control], signal);
    for (const [file, destination] of [
      ["mistclone-supervisor.py", "supervisor.py"],
      ["mistclone-plan.json", "plan.json"],
      ["mistclone-source.tar.gz", "source.tar.gz"],
      ...(edit ? [["mistclone-readme.json", "readme.json"]] : []),
    ]) {
      await runRoot(session, "install", ["-m", "0600", file, control + "/" + destination], signal);
    }
    await runRoot(session, "useradd", ["--create-home", "--shell", "/bin/bash", "mistclone-runner"], signal);
    await runRoot(session, "python3", ["-I", supervisor, "stage"], signal);
    const runtime = await session.runCommand({ cmd: "bash", args: [
      "-c", "node --version && npm --version",
    ], signal });
    if (runtime.exitCode !== 0) throw new Error("Sandbox runtime unavailable");
    const [nodeVersion, npmVersion] = (await runtime.stdout({ signal })).trim().split(/\r?\n/);
    if (!/^v\d+\.\d+\.\d+$/.test(nodeVersion) || !/^\d+\.\d+\.\d+$/.test(npmVersion)) {
      throw new Error("Sandbox runtime profile unavailable");
    }
    return {
      location: { name, sessionId: session.sessionId, expiresAt },
      profile: {
        imageRevision: sandbox.image ?? managedImage,
        nodeVersion: nodeVersion.replace(/^v/, ""),
        npmVersion,
        vcpus: sandbox.vcpus ?? 2,
        memoryMiB: sandbox.memory ?? 2048,
        limitsId: sandboxLimitsId,
        networkPolicyId: "npm-registry-only-v1",
      },
    };
  } catch (error) {
    await sandbox.stop({ signal: AbortSignal.timeout(3_000) }).catch(() => {});
    throw error;
  }
}

export async function startSandboxStep(
  location: SandboxLocation, launch: Launch, outputLimit: number, signal: AbortSignal,
) {
  const session = await sessionFor(location, signal);
  const millisecondsLeft = Date.parse(launch.deadlineAt) - Date.now();
  if (millisecondsLeft <= 0) throw new Error("Step deadline elapsed");
  const command = await session.runCommand({
    cmd: "python3",
    args: ["-I", supervisor, "execute", String(launch.position), launch.id,
      String(Date.parse(launch.deadlineAt)), String(Math.max(0, outputLimit))],
    sudo: true,
    detached: true,
    signal,
  });
  return command.cmdId;
}

async function inspectStep(session: Session, launch: Launch, signal: AbortSignal): Promise<SandboxObservation> {
  const inspection = await runRoot(session, "python3", ["-I", supervisor, "inspect", launch.id], signal);
  const content = await inspection.stdout({ signal });
  const firstNewline = content.indexOf("\n");
  if (firstNewline < 0) throw new Error("Invalid supervisor response");
  const result = JSON.parse(content.slice(0, firstNewline)) as StepEvidence | null;
  return { result, output: Buffer.from(content.slice(firstNewline + 1), "base64") };
}

export async function observeSandboxStep(
  location: SandboxLocation, launch: Launch, signal: AbortSignal,
): Promise<SandboxObservation> {
  const session = await sessionFor(location, signal);
  const inspection = await inspectStep(session, launch, signal);
  if (!inspection.result && launch.commandId) {
    const command = await session.getCommand(launch.commandId, { signal });
    if (command.exitCode !== null) {
      const final = await inspectStep(session, launch, signal);
      return {
        output: final.output,
        result: final.result ?? { state: "INCOMPLETE", exitCode: null, httpStatus: null, truncated: false },
      };
    }
  }
  return inspection;
}

export async function stopSandbox(location: SandboxLocation, signal: AbortSignal) {
  if (Date.parse(location.expiresAt) <= Date.now()) return;
  const sandbox = await Sandbox.get({ name: location.name, signal });
  const session = sandbox.currentSession();
  if (session.sessionId === location.sessionId) await session.stop({ signal });
}
