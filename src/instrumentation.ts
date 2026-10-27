import type { Instrumentation } from "next";

/**
 * Every unhandled server error becomes one structured log line, which Vercel
 * keeps and can forward to any log drain or alerting. Only the path without
 * its query string is logged: order links carry a private token in the path,
 * so /order/... is reduced to its route.
 */
export const onRequestError: Instrumentation.onRequestError = async (error, request, context) => {
  const { log } = await import("@/lib/log");
  const path = request.path.split("?")[0];
  log.error("request.unhandled_error", {
    route: context.routePath,
    routeType: context.routeType,
    method: request.method,
    path: path.startsWith("/order/") ? "/order/[token]" : path,
    digest: typeof error === "object" && error !== null && "digest" in error ? String(error.digest) : undefined,
    error: error instanceof Error ? error : String(error).slice(0, 300),
  });
};
