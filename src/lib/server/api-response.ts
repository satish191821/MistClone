export function apiResponse(data: unknown, status = 200, headers?: HeadersInit) {
  const responseHeaders = new Headers(headers);
  responseHeaders.set("Cache-Control", "private, no-store");
  return Response.json(data, { status, headers: responseHeaders });
}

export function apiError(code: string, message: string, status: number, headers?: HeadersInit) {
  return apiResponse({ error: { code, message } }, status, headers);
}

export function storageUnavailable() {
  return apiError("UNAVAILABLE", "Run service is temporarily unavailable.", 503);
}
