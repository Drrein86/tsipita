import { DISH_HAMBURGER_JPEG_BASE64 } from "@/lib/dish-hamburger-data";

export function GET() {
  const body = Buffer.from(DISH_HAMBURGER_JPEG_BASE64, "base64");
  return new Response(body, {
    headers: {
      "Content-Type": "image/jpeg",
      "Cache-Control": "public, max-age=31536000, immutable",
    },
  });
}
