import app from "./app";
import { logger } from "./lib/logger";
import { runMigrations, runSeeds } from "./lib/migrations";

const rawPort = process.env["PORT"];

if (!rawPort) {
  throw new Error(
    "PORT environment variable is required but was not provided.",
  );
}

const port = Number(rawPort);

if (Number.isNaN(port) || port <= 0) {
  throw new Error(`Invalid PORT value: "${rawPort}"`);
}

async function startServer() {
  await runMigrations();
  await new Promise<void>((resolve, reject) => {
    const server = app.listen(port, (err?: Error) => {
      if (err) {
        logger.error({ err }, "Error listening on port");
        reject(err);
        return;
      }
      logger.info({ port }, "Server listening");
      resolve();
    });
    server.on("error", reject);
  });
  await runSeeds();
}

startServer().catch(err => {
  logger.fatal({ err }, "API server startup failed");
  process.exitCode = 1;
});
