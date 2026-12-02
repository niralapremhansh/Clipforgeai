import { NextRequest, NextResponse } from "next/server";

const BACKEND_BASE =
  process.env.CLIPFORGE_BACKEND_URL ||
  process.env.BACKEND_URL ||
  process.env.NEXT_PUBLIC_BACKEND_URL ||
  "http://127.0.0.1:5000";

/**
 * Proxies an incoming Next.js App Router request to the local FastAPI backend.
 * Returns a NextResponse if the backend responded (including 4xx/5xx errors),
 * or returns `null` ONLY if the backend is unreachable (e.g. on Embarko Cloud).
 */
export async function proxyToBackend(
  req: NextRequest,
  backendPath?: string,
  timeoutMs: number = 30000
): Promise<NextResponse | null> {
  const targetPath = backendPath ?? req.nextUrl.pathname;
  const search = req.nextUrl.search || "";
  const targetUrl = `${BACKEND_BASE}${targetPath}${search}`;

  const headers = new Headers();
  const auth = req.headers.get("authorization");
  if (auth) headers.set("authorization", auth);

  const contentType = req.headers.get("content-type");
  if (contentType) headers.set("content-type", contentType);

  const range = req.headers.get("range");
  if (range) headers.set("range", range);

  const cookie = req.headers.get("cookie");
  if (cookie) headers.set("cookie", cookie);

  let body: ArrayBuffer | undefined;
  if (req.method !== "GET" && req.method !== "HEAD") {
    try {
      const buf = await req.arrayBuffer();
      if (buf.byteLength > 0) {
        body = buf;
      }
    } catch {
      // ignore empty body
    }
  }

  try {
    let res = await fetch(targetUrl, {
      method: req.method,
      headers,
      body,
      redirect: "manual",
      signal: AbortSignal.timeout(timeoutMs),
    });

    // Follow FastAPI trailing-slash 307/308 redirects server-side so 127.0.0.1:5000 never leaks to browser
    if ((res.status === 307 || res.status === 308) && res.headers.get("location")) {
      const loc = res.headers.get("location")!;
      const resolvedUrl = loc.startsWith("http") ? loc : `${BACKEND_BASE}${loc.startsWith("/") ? "" : "/"}${loc}`;
      res = await fetch(resolvedUrl, {
        method: req.method,
        headers,
        body,
        redirect: "manual",
        signal: AbortSignal.timeout(timeoutMs),
      });
    }

    const respHeaders = new Headers();
    const resContentType = res.headers.get("content-type");
    if (resContentType) respHeaders.set("content-type", resContentType);
    const contentDisp = res.headers.get("content-disposition");
    if (contentDisp) respHeaders.set("content-disposition", contentDisp);
    const contentRange = res.headers.get("content-range");
    if (contentRange) respHeaders.set("content-range", contentRange);
    const acceptRanges = res.headers.get("accept-ranges");
    if (acceptRanges) respHeaders.set("accept-ranges", acceptRanges);
    const contentLen = res.headers.get("content-length");
    if (contentLen) respHeaders.set("content-length", contentLen);

    const safeBody = res.status === 204 || res.status === 304 ? null : res.body;
    // Stream response body directly without buffering large MP4/ZIP payloads in Node memory
    return new NextResponse(safeBody, {
      status: res.status,
      headers: respHeaders,
    });
  } catch {
    // Connection refused / network error -> local FastAPI is not running (cloud mode)
    return null;
  }
}
