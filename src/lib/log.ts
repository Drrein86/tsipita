/**
 * Structured, single-line JSON logs (Vercel → Log Drains / any collector).
 * Keys that may carry personal data or secrets are redacted before writing,
 * so a careless call site can't leak a phone number or a token.
 */

type Level = "debug" | "info" | "warn" | "error";
type Fields = Record<string, unknown>;

const REDACT = /pass|secret|token|cookie|authorization|phone|email|address|street|card|cvv|hash|recipient|name/i;
const ALLOWED = new Set(["event", "orderId", "paymentId", "requestId", "provider", "template", "channel", "audience"]);

function scrub(fields: Fields): Fields {
  const clean: Fields = {};
  for (const [key, value] of Object.entries(fields)) {
    if (!ALLOWED.has(key) && REDACT.test(key)) {
      clean[key] = "[redacted]";
    } else if (value instanceof Error) {
      clean[key] = { name: value.name, message: value.message.slice(0, 300) };
    } else {
      clean[key] = value;
    }
  }
  return clean;
}

function write(level: Level, event: string, fields: Fields = {}) {
  const line = JSON.stringify({
    level,
    event,
    time: new Date().toISOString(),
    env: process.env.VERCEL_ENV ?? process.env.NODE_ENV,
    ...scrub(fields),
  });
  if (level === "error") console.error(line);
  else if (level === "warn") console.warn(line);
  else if (level === "debug") {
    if (process.env.LOG_LEVEL === "debug") console.log(line);
  } else console.log(line);
}

export const log = {
  debug: (event: string, fields?: Fields) => write("debug", event, fields),
  info: (event: string, fields?: Fields) => write("info", event, fields),
  warn: (event: string, fields?: Fields) => write("warn", event, fields),
  error: (event: string, fields?: Fields) => write("error", event, fields),
};
