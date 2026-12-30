import type { Report, Run, RuntimeProfile, Step } from "./types";

export type ReadmeEdit = {
  kind: "insert" | "replace";
  file: string;
  line: number;
  original: string;
  added: string;
};

export function proposedReadmeEdit(diff: string, failure: Step): ReadmeEdit | null {
  if (!failure.command || failure.readmeLines[0] !== failure.readmeLines[1]) return null;

  const lines = diff.split("\n");
  const gitHeader = lines[0].startsWith("diff --git ") ? lines.shift() : undefined;
  if (lines.at(-1) === "") lines.pop();
  const [oldFile, newFile, header, ...hunk] = lines;
  const file = /^--- a\/(README(?:\.[a-z0-9_-]+)?)$/i.exec(oldFile ?? "")?.[1];
  if (!file || newFile !== `+++ b/${file}` || (gitHeader && gitHeader !== `diff --git a/${file} b/${file}`)) return null;

  const span = /^@@ -(0|[1-9]\d*)(?:,([0-7]))? \+([1-9]\d*)(?:,([1-7]))? @@$/.exec(header ?? "");
  if (!span) return null;
  const oldCount = Number(span[2] ?? 1);
  const newCount = Number(span[4] ?? 1);
  const start = Number(span[1]) + Number(oldCount === 0);
  if (start < 1 || start !== Number(span[3])) return null;

  const line = failure.readmeLines[0];
  const offset = line - start;
  if (!Number.isSafeInteger(offset) || offset < 0) return null;
  const kind = newCount === oldCount + 1 ? "insert" : "replace";
  const addedIndex = offset + Number(kind === "replace");
  const added = hunk[addedIndex]?.startsWith("+") ? hunk[addedIndex].slice(1) : "";
  if (!added.trim() || added === failure.command) return null;

  const original = failure.command;
  const expectedRemoval = kind === "replace" ? 1 : 0;
  if (hunk.length !== oldCount + 1 || newCount !== oldCount + 1 - expectedRemoval) return null;
  if (!hunk.every((text, index) => index === addedIndex || (
    kind === "replace" && index === offset ? text === `-${original}` : text.startsWith(" ")
  ))) return null;

  // When the insertion includes context after the added line, that context starts with the original command.
  if (kind === "insert" && offset + 1 < hunk.length && hunk[offset + 1] !== ` ${original}`) return null;
  return { kind, file, line, original, added };
}

function hasOrderedPlan(run: Run) {
  return run.steps.length > 0 && run.steps.every((step, index) => step.required === true && step.position === index + 1);
}

export function recordedPass(run: Run | null): run is Run {
  return run?.status === "PASSED" && run.firstFailurePosition === null && hasOrderedPlan(run)
    && run.steps.every((step) => step.status === "PASSED");
}

function sameProfile(left: RuntimeProfile, right: RuntimeProfile) {
  return left && right && left.imageRevision && left.nodeVersion && left.npmVersion && left.limitsId && left.networkPolicyId
    && Number.isFinite(left.vcpus) && Number.isFinite(left.memoryMiB)
    && left.imageRevision === right.imageRevision && left.nodeVersion === right.nodeVersion && left.npmVersion === right.npmVersion
    && left.vcpus === right.vcpus && left.memoryMiB === right.memoryMiB
    && left.limitsId === right.limitsId && left.networkPolicyId === right.networkPolicyId;
}

type FixEvidence = Pick<Report, "commitSha" | "baseline" | "verification"> & { readmeDiff?: Report["readmeDiff"] };

// This guards explanations of a saved verdict. The runner remains responsible for verifying the README.
export function recordedVerifiedFix({ commitSha, baseline, verification, readmeDiff }: FixEvidence): ReadmeEdit | null {
  if (!commitSha || !readmeDiff || baseline?.attempt !== "BASELINE" || verification?.attempt !== "VERIFICATION"
      || baseline.commitSha !== commitSha || verification.commitSha !== commitSha || !sameProfile(baseline.profile, verification.profile)
      || baseline.status !== "FAILED" || !hasOrderedPlan(baseline) || !recordedPass(verification)) return null;

  const failureIndex = (baseline.firstFailurePosition ?? 0) - 1;
  const failure = baseline.steps[failureIndex];
  if (failure?.status !== "FAILED" || baseline.steps.slice(0, failureIndex).some((step) => step.status !== "PASSED")
      || baseline.steps.slice(failureIndex + 1).some((step) => step.status !== "UNRUN")) return null;

  const edit = proposedReadmeEdit(readmeDiff, failure);
  if (!edit) return null;

  const insertion = edit.kind === "insert";
  if (verification.steps.length !== baseline.steps.length + Number(insertion)) return null;
  if (insertion) {
    const added = verification.steps[failureIndex];
    if (added.kind !== "COMMAND" || added.command !== edit.added || added.readinessEndpoint !== null
        || added.readmeLines[0] !== edit.line || added.readmeLines[1] !== edit.line) return null;
  }

  const planMatches = baseline.steps.every((original, index) => {
    const shift = insertion && index >= failureIndex ? 1 : 0;
    const replay = verification.steps[index + shift];
    const command = !insertion && index === failureIndex ? edit.added : original.command;
    return replay.command === command && replay.kind === original.kind && replay.readinessEndpoint === original.readinessEndpoint
      && replay.readmeLines[0] === original.readmeLines[0] + shift && replay.readmeLines[1] === original.readmeLines[1] + shift;
  });
  return planMatches ? edit : null;
}
