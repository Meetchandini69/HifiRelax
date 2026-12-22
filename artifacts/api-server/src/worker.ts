/**
 * Cloudflare Workers entry point.
 *
 * The same Express app that runs on Railway is served here through
 * `cloudflare:node`'s Node HTTP server support. Static files (the built
 * React app in artifacts/classifieds/dist) are served by the ASSETS binding
 * before this Worker runs; see wrangler.jsonc for which paths reach it.
 */
import { handleAsNodeRequest } from "cloudflare:node";
import pg from "pg";
import { runWithPool } from "@workspace/db";
import app from "./app";
import { setIndexHtmlLoader } from "./lib/seoRenderer";

import { mediaBucket, type MediaBucket } from "./lib/mediaBucket";

interface Env {
  MEDIA: MediaBucket;
  ASSETS: { fetch(input: Request | URL | string): Promise<Response> };
  /** Optional Hyperdrive binding (free plan): pooled, low-latency Postgres. */
  HYPERDRIVE?: { connectionString: string };
  /** Direct Postgres connection string (secret), used when no Hyperdrive. */
  DATABASE_URL?: string;
}

interface Ctx {
  waitUntil(promise: Promise<unknown>): void;
}

// Port is only a routing key inside the Worker; nothing listens on the network.
const PORT = 8787;
app.listen(PORT);

const CANONICAL_HOST = "vipnightqueens.com";

const STATIC_FALLBACK =new Set(["/robots.txt", "/sitemap.xml", "/sitemap.html"]);

export default {
  async fetch(request: Request, env: Env, ctx: Ctx): Promise<Response> {
    // One canonical host: https://vipnightqueens.com (www and http redirect).
    const url = new URL(request.url);
    if (url.hostname.endsWith(CANONICAL_HOST) &&
        (url.hostname !== CANONICAL_HOST || url.protocol === "http:")) {
      url.hostname = CANONICAL_HOST;
      url.protocol = "https:";
      return Response.redirect(url.toString(), 301);
    }

    const media = /^\/api\/media\/([0-9a-f-]{36}(?:\.webp|\/[^/]+\.webp))$/.exec(url.pathname);
    if (media && (request.method === "GET" || request.method === "HEAD")) {
      let key: string;
      try {
        key = decodeURIComponent(media[1]);
      } catch {
        return new Response(null, { status: 404 });
      }
      if (!/^[0-9a-f-]{36}(?:\.webp|\/[\p{L}\p{M}\p{N} _.()-]{1,100}\.webp)$/u.test(key)) {
        return new Response(null, { status: 404 });
      }
      const object = await env.MEDIA.get(key);
      if (!object) return new Response(null, { status: 404 });
      return new Response(request.method === "HEAD" ? null : object.body, {
        headers: { "Content-Type": "image/webp", "Cache-Control": "public, max-age=31536000, immutable", "X-Content-Type-Options": "nosniff" },
      });
    }

    setIndexHtmlLoader(async () => {
      const res = await env.ASSETS.fetch(new URL("/", request.url));
      return res.ok ? res.text() : null;
    });

    const connectionString = env.HYPERDRIVE?.connectionString ?? env.DATABASE_URL;
    if (!connectionString) {
      return new Response("Database is not configured (set DATABASE_URL or HYPERDRIVE)", { status: 500 });
    }

    // Workers cannot reuse sockets across requests: one small pool per request.
    const pool = new pg.Pool({ connectionString, max: 3 });
    try {
      const response = await mediaBucket.run(env.MEDIA, () => runWithPool(pool, () => handleAsNodeRequest(PORT, request)));
      // robots.txt / sitemaps: when the DB has no override, Express falls
      // through to 404; serve the static file from the build instead.
      if (response.status === 404 && STATIC_FALLBACK.has(new URL(request.url).pathname)) {
        return env.ASSETS.fetch(request);
      }
      return response;
    } finally {
      ctx.waitUntil(pool.end().catch(() => {}));
    }
  },
};
