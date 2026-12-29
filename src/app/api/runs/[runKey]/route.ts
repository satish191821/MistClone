import { apiError, apiResponse, storageUnavailable } from "../../../../lib/server/api-response";
import { readRunProgress } from "../../../../lib/server/run-service";

export async function GET(request: Request, { params }: { params: Promise<{ runKey: string }> }) {
  const { runKey } = await params;
  const cursor = new URL(request.url).searchParams.get("after") ?? "0";
  const after = Number(cursor);
  if (!/^\d+$/.test(cursor) || !Number.isSafeInteger(after)) return apiError("INVALID_CURSOR", "Supply a valid output cursor.", 400);
  try {
    const progress = await readRunProgress(runKey, after);
    return progress ? apiResponse(progress) : apiError("NOT_FOUND", "This run is unavailable.", 404);
  } catch {
    return storageUnavailable();
  }
}
