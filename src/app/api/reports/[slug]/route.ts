import { findRealReport } from "../../../../lib/real-reports";
import { apiError, apiResponse, storageUnavailable } from "../../../../lib/server/api-response";

export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const archived = findRealReport(slug);
  if (archived) return apiResponse(archived);
  try {
    const { readPublishedReport } = await import("../../../../lib/server/run-service");
    const report = await readPublishedReport(slug);
    return report ? apiResponse(report) : apiError("NOT_FOUND", "This report is unavailable.", 404);
  } catch {
    return storageUnavailable();
  }
}
