import { buildApp } from "./app.ts";
import { loadConfig } from "./shared/config.ts";

const config = loadConfig();
const app = buildApp(config);

try {
  await app.listen({ port: config.port, host: config.host });
} catch (err) {
  app.log.error(err);
  process.exit(1);
}
