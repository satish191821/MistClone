import { apiError, apiResponse, storageUnavailable } from "../../../lib/server/api-response";
import { normalizePublicRepositoryUrl } from "../../../lib/server/github-repository";
import { admitRun } from "../../../lib/server/run-service";

const bodyLimit = 2048;

async function submissionBody(request: Request): Promise<unknown> {
  if (!request.body) return null;
  const reader = request.body.getReader();
  const decoder = new TextDecoder();
  let bytes = 0;
  let text = "";
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) return JSON.parse(text + decoder.decode());
      bytes += value.byteLength;
      if (bytes > bodyLimit) {
        void reader.cancel();
        return null;
      }
      text += decoder.decode(value, { stream: true });
    }
  } catch {
    return null;
  } finally {
    reader.releaseLock();
  }
}

export async function POST(request: Request) {
  const key = request.headers.get("idempotency-key") ?? "";
  if (!/^[A-Za-z0-9_-]{16,100}$/.test(key)) return apiError("INVALID_KEY", "Supply a valid submission key.", 400);
  const body = await submissionBody(request);
  const url = body && typeof body === "object" && "repositoryUrl" in body && typeof body.repositoryUrl === "string"
    ? normalizePublicRepositoryUrl(body.repositoryUrl)
    : null;
  if (!url) return apiError("INVALID_REPOSITORY", "Enter a public repository URL such as https://github.com/owner/repo.", 400);
  try {
    const result = await admitRun(request, url, key);
    if (!result) return apiError("UNAVAILABLE", "MistClone could not establish a trusted visitor address.", 503);
    if ("conflict" in result) return apiError("CONFLICT", "This submission key already belongs to another repository.", 409);
    if ("retryAfter" in result) {
      const message = result.limit === "visitor" ? "You’ve reached the limit of 5 checks per hour."
        : "MistClone has reached its daily limit of 30 checks.";
      return apiError("RATE_LIMITED", message, 429, { "Retry-After": String(result.retryAfter) });
    }
    return apiResponse({ runKey: result.runKey, runUrl: "/runs/" + result.runKey }, 202);
  } catch {
    return storageUnavailable();
  }
}
