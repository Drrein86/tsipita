import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

import { getPrisma, isDatabaseConfigured } from "@/lib/prisma";
import { contentSecurityPolicy, newNonce } from "@/lib/security/csp";
import { allSeoSlugs, isPageCategory } from "@/lib/seo-routes";

const slugs = new Set(allSeoSlugs());
const DEV = process.env.NODE_ENV === "development";

/** A main dish added in the admin under this slug. */
async function isDishSlug(slug: string): Promise<boolean> {
  if (!/^[a-z0-9-]{1,80}$/.test(slug) || !isDatabaseConfigured()) return false;
  const dish = await getPrisma().dish.findFirst({
    where: { slug, archivedAt: null },
    select: { categoryId: true },
  });
  return dish !== null && isPageCategory(dish.categoryId);
}

/** Unknown menu URLs are answered here, so the status is a real 404 and not a streamed 200. */
async function isUnknownMenuUrl(pathname: string): Promise<boolean> {
  const match = pathname.match(/^\/menu\/([^/]+)\/?$/);
  if (!match) return false;
  let slug: string;
  try {
    slug = decodeURIComponent(match[1] ?? "");
  } catch {
    return true; // malformed percent-encoding is a 404, not a 500
  }
  if (slugs.has(slug)) return false;
  try {
    return !(await isDishSlug(slug));
  } catch {
    // Database trouble: let the page decide (it shows its own error state).
    return false;
  }
}

const NOT_FOUND_HTML = `<!doctype html>
<html lang="he" dir="rtl">
<head>
<meta charset="utf-8" />
<meta name="robots" content="noindex, nofollow" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>הדף לא נמצא | ציפיתה</title>
</head>
<body style="margin:0;min-height:100vh;display:grid;place-items:center;background:#0B0A09;color:#F5F0E7;font-family:Heebo,Arial,sans-serif;text-align:center;padding:24px">
<main>
<p style="color:#F51E32;font-size:4rem;margin:0">404</p>
<h1 style="font-size:1.8rem">הדף הזה לא קיים</h1>
<p><a href="/menu" style="color:#F5F0E7">לתפריט</a></p>
</main>
</body>
</html>`;

export async function proxy(request: NextRequest) {
  const nonce = newNonce();
  const https = request.nextUrl.protocol === "https:" || request.headers.get("x-forwarded-proto") === "https";
  const csp = contentSecurityPolicy(nonce, { dev: DEV, https });

  if (await isUnknownMenuUrl(request.nextUrl.pathname)) {
    return new NextResponse(NOT_FOUND_HTML, {
      status: 404,
      headers: {
        "content-type": "text/html; charset=utf-8",
        "x-robots-tag": "noindex, nofollow",
        "content-security-policy": csp,
      },
    });
  }

  // Next.js reads the nonce from the request's CSP header and puts it on its scripts.
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("x-pathname", request.nextUrl.pathname);
  requestHeaders.set("content-security-policy", csp);
  const response = NextResponse.next({ request: { headers: requestHeaders } });
  response.headers.set("content-security-policy", csp);
  return response;
}

export const config = {
  matcher: [
    {
      // Pages only: not API routes, build assets, images or files with an extension.
      source: "/((?!api/|_next/static|_next/image|_vercel|images/|.*\\.[a-zA-Z0-9]+$).*)",
      missing: [
        { type: "header", key: "next-router-prefetch" },
        { type: "header", key: "purpose", value: "prefetch" },
      ],
    },
  ],
};
