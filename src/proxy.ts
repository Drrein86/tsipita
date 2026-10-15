import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

import { allSeoSlugs } from "@/lib/seo-routes";

const slugs = new Set(allSeoSlugs());

/**
 * Unknown menu URLs are rejected before the layout streams, so the response
 * status stays 404. Valid dish and category slugs continue into the page.
 */
export function proxy(request: NextRequest) {
  const match = request.nextUrl.pathname.match(/^\/menu\/([^/]+)\/?$/);
  if (!match) return NextResponse.next();

  const slug = decodeURIComponent(match[1] ?? "");
  if (slugs.has(slug)) return NextResponse.next();

  const html = `<!doctype html>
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

  return new NextResponse(html, {
    status: 404,
    headers: {
      "content-type": "text/html; charset=utf-8",
      "x-robots-tag": "noindex, nofollow",
    },
  });
}

export const config = {
  matcher: "/menu/:slug",
};
