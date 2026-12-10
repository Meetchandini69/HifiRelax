/** Minimal pino-http replacement for Cloudflare Workers (aliased in wrangler.jsonc). */
type Logger = { info: (obj: unknown, msg?: string) => void };

export default function pinoHttp(options: { logger?: Logger } = {}) {
  return (req: any, res: any, next: () => void) => {
    req.log = options.logger;
    const start = Date.now();
    res.on("finish", () => {
      options.logger?.info({
        method: req.method,
        url: req.url?.split("?")[0],
        statusCode: res.statusCode,
        ms: Date.now() - start,
      }, "request completed");
    });
    next();
  };
}
