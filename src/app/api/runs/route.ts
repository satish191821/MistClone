import { apiError, apiResponse, storageUnavailable } from "../../../lib/server/api-response";
import { normalizePublicRepositoryUrl, precheckRepository, SetupSelectionUnavailable } from "../../../lib/server/github-repository";
import { createSetupSelector } from "../../../lib/server/readme-selection";
import { admitRun, beginPrecheck } from "../../../lib/server/run-service";

export const maxDuration = 60;

const bodyLimit = 2048;

function admitted(runKey: string) {
  return apiResponse({ runKey, runUrl: "/runs/" + runKey }, 202);
}

function conflict() {
  return apiError("CONFLICT", "This submission key already belongs to another repository.", 409);
}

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
    const permit = await beginPrecheck(request, url, key);
    if (!permit) return apiError("UNAVAILABLE", "MistClone could not establish a trusted visitor address.", 503);
    if ("runKey" in permit) return admitted(permit.runKey);
    if ("conflict" in permit) return conflict();
    if ("retryAfter" in permit) {
      return apiError("RATE_LIMITED", "MistClone has reached a pre-check limit.", 429,
        { "Retry-After": String(permit.retryAfter) });
    }

    let precheck;
    try {
      precheck = await precheckRepository(url, request.signal, fetch, (input, signal) => {
        const apiKey = process.env.OPENAI_API_KEY;
        if (!apiKey) throw new SetupSelectionUnavailable();
        return createSetupSelector(apiKey)(input, AbortSignal.any([signal, AbortSignal.timeout(20_000)]));
      });
    } catch (error) {
      if (error instanceof SetupSelectionUnavailable) {
        return apiError("SETUP_SELECTION_UNAVAILABLE", "AI setup selection is temporarily unavailable. Try again in a moment.", 503);
      }
      return apiError("GITHUB_UNAVAILABLE", "Couldn’t read the repository from GitHub. Try again in a moment.", 503);
    }
    if ("checks" in precheck) return apiResponse({ checks: precheck.checks }, 422);

    const result = await admitRun(request, url, key, precheck);
    if (!result) return storageUnavailable();
    if ("conflict" in result) return conflict();
    if ("retryAfter" in result) {
      const message = result.limit === "visitor" ? "You’ve reached the limit of 5 checks per hour."
        : "MistClone has reached its daily limit of 30 checks.";
      return apiError("RATE_LIMITED", message, 429, { "Retry-After": String(result.retryAfter) });
    }
    return admitted(result.runKey);
  } catch {
    return storageUnavailable();
  }
}
