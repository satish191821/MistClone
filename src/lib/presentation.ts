import type { Report, Run, Step } from "./types";

export const verdictLabels: Record<Report["verdict"], string> = {
  PASSED: "Passed",
  VERIFIED_FIX: "Verified fix",
  UNVERIFIED: "Unverified",
  NOT_SUPPORTED: "Not supported here",
};

const statusLabels: Record<Step["status"] | Run["status"], string> = {
  PENDING: "Pending",
  STARTING: "Starting",
  RUNNING: "Running",
  PASSED: "Passed",
  FAILED: "Failed",
  BLOCKED: "Blocked",
  TIMED_OUT: "Timed out",
  INCOMPLETE: "Incomplete",
  SKIPPED: "Skipped",
  UNRUN: "Unrun",
  QUEUED: "Queued",
  CANCELLED: "Cancelled",
};

export function statusLabel(status: Step["status"] | Run["status"]) {
  return statusLabels[status];
}

export function repositoryName(repositoryUrl: string) {
  return new URL(repositoryUrl).pathname.slice(1);
}

export function normalizeRepositoryUrl(value: string) {
  const match = /^https:\/\/github\.com\/([a-z0-9](?:[a-z0-9-]{0,37}[a-z0-9])?)\/([a-z0-9_.-]{1,100})\/?$/i.exec(value.trim());
  if (!match) return null;

  const owner = match[1];
  const repo = match[2].replace(/\.git$/i, "");
  if (!repo || repo === "." || repo === "..") return null;

  return `https://github.com/${owner}/${repo}`;
}
