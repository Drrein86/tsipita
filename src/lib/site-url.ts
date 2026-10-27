import { SITE_URL } from "@/lib/brand";

/**
 * Absolute base URL for links that leave the browser (payment callbacks,
 * links in emails). Preview deployments use their own host so a test payment
 * never calls back into production.
 */
export function publicBaseUrl(): string {
  if (process.env.VERCEL_ENV === "preview" && process.env.VERCEL_URL) {
    return `https://${process.env.VERCEL_URL}`;
  }
  return SITE_URL;
}
