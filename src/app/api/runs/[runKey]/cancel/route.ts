import { apiError, apiResponse, storageUnavailable } from "../../../../../lib/server/api-response";
import { cancelRun, requestRunProgress } from "../../../../../lib/server/run-service";

export const maxDuration = 45;

export async function POST(_request: Request, { params }: { params: Promise<{ runKey: string }> }) {
  const { runKey } = await params;
  try {
    if (!await cancelRun(runKey)) return apiError("NOT_FOUND", "This run is unavailable.", 404);
    await requestRunProgress(runKey).catch(() => {});
    return apiResponse({ runUrl: "/runs/" + runKey }, 202);
  } catch {
    return storageUnavailable();
  }
}
