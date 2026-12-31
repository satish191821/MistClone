import type { OutputChunk, Step } from "../types";
import type { StepEvidence } from "./sandbox-runner";

export type StoredOutput = OutputChunk & { sourceStart: number; sourceEnd: number };

const secretPatterns = [
  /\b(?:sb_secret_|gh[pousr]_|github_pat_|sk-(?:proj-)?|npm_)[A-Za-z0-9_-]{10,}\b/g,
  /\beyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\b/g,
  /\b(?:Bearer|Basic)[ \t]+[A-Za-z0-9._~+/-]+=*/gi,
  // Check for a sensitive word once so a missing separator cannot retry every possible split of the key.
  /(?<![\w-])["']?(?=[\w-]*(?:token|secret|password|api[_-]?key|authorization))[\w-]+["']?[ \t]*[:=][ \t]*(?:"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|[^ \t,;]+)/gi,
  /https?:\/\/[^/ \t]+@/gi,
];

export function sanitizeText(text: string) {
  let privateKey = false;
  const normalized = text.replace(/\x1b\[[0-?]*[ -/]*[@-~]/g, "")
    .replace(/[\x00-\x08\x0b-\x1f\x7f\u202a-\u202e\u2066-\u2069]/g, "");
  return normalized.split("\n").map((line) => {
    if (/-----BEGIN [^-]*PRIVATE KEY-----/.test(line)) privateKey = true;
    if (!privateKey) return secretPatterns.reduce((safe, pattern) => safe.replace(pattern, "[redacted]"), line);
    if (/-----END [^-]*PRIVATE KEY-----/.test(line)) privateKey = false;
    return "[redacted]";
  }).join("\n");
}

export function appendOutput(
  existing: StoredOutput[], position: number, output: Buffer, terminal: boolean, truncated: boolean,
  attempt: OutputChunk["attempt"] = "BASELINE",
): StoredOutput[] {
  const previous = existing.findLast(chunk => chunk.attempt === attempt && chunk.stepPosition === position)?.sourceEnd ?? 0;
  const boundary = terminal && !truncated ? output.length : output.lastIndexOf(10) + 1;
  const end = terminal ? output.length : boundary;
  if (end <= previous) return existing;
  // Redact the whole bounded prefix to account for a private-key block spanning polls.
  let previousLines = 0;
  for (const byte of output.subarray(0, previous)) if (byte === 10) previousLines++;
  const prefix = sanitizeText(output.subarray(0, boundary).toString("utf8"));
  const suffix = terminal && truncated && end > boundary ? "[partial output withheld]\n" : "";
  const text = prefix.split("\n").slice(previousLines).join("\n") + suffix;
  return [...existing, {
    cursor: (existing.at(-1)?.cursor ?? 0) + 1,
    attempt,
    stepPosition: position,
    text,
    sourceStart: previous,
    sourceEnd: end,
  }];
}

export function setupOutcome(step: Step, result: StepEvidence, output: string): Pick<Step, "status" | "message"> {
  if (result.state === "FAILED" && (result.exitCode === 137 || result.exitCode === 143 || result.exitCode === -9)) return {
    status: "INCOMPLETE",
    message: "Our computer ran out of memory. This doesn't mean your README is wrong.",
  };
  if (result.state === "TIMED_OUT") return {
    status: "TIMED_OUT",
    message: step.kind === "HTTP_READINESS" ? "Timed out waiting for HTTP response." : "Our time limit stopped this step. This doesn't mean your README is wrong.",
  };
  if (result.state === "INCOMPLETE") return { status: "INCOMPLETE", message: "The sandbox could not confirm the step result." };
  if (result.state === "FAILED") {
    const host = output.match(/(?:getaddrinfo (?:ENOTFOUND|EAI_AGAIN)|Could not resolve host:)[ \t]+([a-z0-9.-]+)/i)?.[1]
      ?.toLowerCase().replace(/\.$/, "");
    if (host?.includes(".") && host !== "registry.npmjs.org") return {
      status: "BLOCKED",
      message: "Not supported here. The sandbox allows downloads only from registry.npmjs.org.",
    };
    if (/\b(?:ENOTFOUND|EAI_AGAIN|ECONNRESET|ECONNREFUSED|ETIMEDOUT|EHOSTUNREACH|ENETUNREACH)\b|curl: \((?:5|6|7|28|35|56)\)/i.test(output)) {
      return { status: "INCOMPLETE", message: "A network request failed. MistClone could not establish the cause." };
    }
    return {
      status: "FAILED",
      message: result.httpStatus !== null ? "The server returned an error response."
        : step.kind === "HTTP_READINESS" ? "No HTTP response. The server exited before the check passed."
        : "The setup command returned a nonzero exit code.",
    };
  }
  return { status: "PASSED", message: null };
}
