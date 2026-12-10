/**
 * Run schema migrations + seed data against DATABASE_URL, then exit.
 *
 *   pnpm --filter @workspace/api-server run migrate
 *
 * Needed for the Cloudflare Workers deployment, which cannot run migrations
 * on startup. Safe to run repeatedly.
 */
import { pool } from "@workspace/db";
import { logger } from "./lib/logger";
import { runMigrations, runSeeds } from "./lib/migrations";

try {
  await runMigrations();
  await runSeeds();
  logger.info("Migrations complete");
} catch (err) {
  logger.fatal({ err }, "Migrations failed");
  process.exitCode = 1;
} finally {
  await pool.end();
}
