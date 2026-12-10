import { AsyncLocalStorage } from "node:async_hooks";
import { drizzle } from "drizzle-orm/node-postgres";
import pg from "pg";
import * as schema from "./schema";

const { Pool } = pg;

// ─── Pool resolution ──────────────────────────────────────────────────────────
//
// Node (Railway / local): one long-lived pool, created lazily from DATABASE_URL.
//
// Cloudflare Workers: sockets cannot be shared between requests, so the Worker
// entry creates a pool per request and runs the request inside runWithPool().
// Every `pool.query(...)` in the routes then resolves to that request's pool.

const poolScope = new AsyncLocalStorage<pg.Pool>();
let globalPool: pg.Pool | null = null;

function getGlobalPool(): pg.Pool {
  if (!globalPool) {
    if (!process.env.DATABASE_URL) {
      throw new Error(
        "DATABASE_URL must be set. Did you forget to provision a database?",
      );
    }
    globalPool = new Pool({ connectionString: process.env.DATABASE_URL });
  }
  return globalPool;
}

export function currentPool(): pg.Pool {
  return poolScope.getStore() ?? getGlobalPool();
}

export function runWithPool<T>(requestPool: pg.Pool, fn: () => T): T {
  return poolScope.run(requestPool, fn);
}

export const pool: pg.Pool = new Proxy(Object.create(Pool.prototype) as pg.Pool, {
  get(_target, prop) {
    const target = currentPool();
    const value = Reflect.get(target, prop, target);
    return typeof value === "function" ? value.bind(target) : value;
  },
});

export const db = drizzle(pool, { schema });

export * from "./schema";
