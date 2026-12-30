/**
 * Credentials from a login page left open across a redeploy.
 *
 * The old login form submitted a Server Action, so a stale page posts
 * multipart form data to /admin/login with React's action encoding
 * (fields like "1_email" / "1_password", plus "$ACTION..." entries)
 * instead of calling /api/admin/login. The current deployment no longer
 * knows that action id and answers with a server error page. Extracting
 * the typed email/password lets the proxy sign the admin in through the
 * normal credential check instead.
 */
export function extractStaleLoginCredentials(
  form: FormData,
): { email: string; password: string } | null {
  let email: string | null = null;
  let password: string | null = null;

  const consider = (key: string, value: unknown) => {
    if (typeof value !== "string" || value.length === 0) return;
    const name = key.toLowerCase();
    if (!email && (name === "email" || name.endsWith("_email")) && value.includes("@")) {
      email = value;
    } else if (!password && (name === "password" || name.endsWith("_password"))) {
      password = value;
    }
  };

  for (const [key, value] of form.entries()) {
    if (typeof value !== "string") continue;
    consider(key, value);
    // Some encodings pack the arguments as JSON under a numeric key.
    if (/^\d+$/.test(key) && (value.startsWith("{") || value.startsWith("["))) {
      try {
        const walk = (node: unknown): void => {
          if (Array.isArray(node)) node.forEach(walk);
          else if (node && typeof node === "object") {
            for (const [k, v] of Object.entries(node)) {
              consider(k, v);
              walk(v);
            }
          }
        };
        walk(JSON.parse(value));
      } catch {
        // Not JSON — the plain field scan above already covered it.
      }
    }
  }

  return email && password ? { email, password } : null;
}
