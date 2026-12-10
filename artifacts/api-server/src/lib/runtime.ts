/** True when running inside Cloudflare Workers (workerd), false on Node. */
export const isWorkers =
  typeof navigator !== "undefined" && navigator.userAgent === "Cloudflare-Workers";
