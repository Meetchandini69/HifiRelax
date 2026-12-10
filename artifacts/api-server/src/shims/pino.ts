/**
 * Minimal pino replacement for Cloudflare Workers (aliased in wrangler.jsonc).
 * Real pino needs worker threads / stdout streams; Workers logs come from
 * console.* and show up in `wrangler tail` and the dashboard.
 */
type Fields = Record<string, unknown>;

function serialize(value: unknown): unknown {
  if (value instanceof Error) return { message: value.message, stack: value.stack };
  if (value && typeof value === "object") {
    const out: Fields = {};
    for (const [k, v] of Object.entries(value)) out[k] = serialize(v);
    return out;
  }
  return value;
}

function createLogger(bindings: Fields = {}) {
  const emit = (method: "log" | "warn" | "error" | "debug") =>
    (objOrMsg?: unknown, msg?: string) => {
      if (typeof objOrMsg === "string") console[method](JSON.stringify({ ...bindings, msg: objOrMsg }));
      else console[method](JSON.stringify({ ...bindings, ...(serialize(objOrMsg) as Fields), msg }));
    };
  const logger = {
    level: "info",
    trace: emit("debug"),
    debug: emit("debug"),
    info: emit("log"),
    warn: emit("warn"),
    error: emit("error"),
    fatal: emit("error"),
    silent: () => {},
    child: (extra: Fields) => createLogger({ ...bindings, ...extra }),
  };
  return logger;
}

export default function pino(_options?: unknown) {
  return createLogger();
}
export { pino };
