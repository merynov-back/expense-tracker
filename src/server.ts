import { buildApp } from "./app.ts";
import { closeDb, initDb } from "./db/client.ts";
import { loadConfig } from "./shared/config.ts";
import { logger } from "./shared/logger.ts";

const config = loadConfig();
if (!config.databaseUrl) {
  logger.fatal("DATABASE_URL is not set");
  process.exit(1);
}

try {
  await initDb(config.databaseUrl);
} catch (err) {
  logger.fatal({ err }, "db is not reachable on start");
  process.exit(1);
}

const app = buildApp(config);

async function shutdown(signal: string) {
  logger.info({ signal }, "shutting down");
  await app.close();
  await closeDb();
  process.exit(0);
}
process.on("SIGTERM", () => void shutdown("SIGTERM"));
process.on("SIGINT", () => void shutdown("SIGINT"));

try {
  await app.listen({ port: config.port, host: config.host });
} catch (err) {
  logger.fatal({ err }, "listen failed");
  process.exit(1);
}
