import { brokenReadmeReport } from "../../../../lib/broken-readme-report";
import { apiError, apiResponse, storageUnavailable } from "../../../../lib/server/api-response";
import { readPublishedReport } from "../../../../lib/server/run-service";

export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (slug === brokenReadmeReport.slug) return apiResponse(brokenReadmeReport);
  try {
    const report = await readPublishedReport(slug);
    return report ? apiResponse(report) : apiError("NOT_FOUND", "This report is unavailable.", 404);
  } catch {
    return storageUnavailable();
  }
}
