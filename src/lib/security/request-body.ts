/**
 * Bounded request-body reading for unauthenticated endpoints.
 *
 * The declared Content-Length is checked BEFORE the body is read, so an
 * oversized payload is rejected without buffering it. Chunked bodies have
 * no declared length, so the actual byte length is checked after reading
 * as well (string length would undercount multibyte characters).
 */

/** True when the declared Content-Length is invalid or over the limit. */
export function declaredBodyTooLarge(headers: Headers, maxBytes: number): boolean {
  const declared = headers.get("content-length");
  if (declared === null) return false;
  if (!/^\d+$/.test(declared.trim())) return true;
  return Number(declared) > maxBytes;
}

/**
 * Reads the body as text, or null when it exceeds maxBytes (declared or
 * actual). Callers treat null as a bad request.
 */
export async function readBodyLimited(
  request: { headers: Headers; text: () => Promise<string> },
  maxBytes: number,
): Promise<string | null> {
  if (declaredBodyTooLarge(request.headers, maxBytes)) return null;
  const body = await request.text();
  if (Buffer.byteLength(body, "utf8") > maxBytes) return null;
  return body;
}
