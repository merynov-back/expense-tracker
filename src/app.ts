import Fastify, { type FastifyBaseLogger, type FastifyError, LogController } from "fastify";
import { query } from "./db/client.ts";
import { genRequestId, registerRequestContext } from "./http/request-context.ts";
import { categoriesRoutes } from "./modules/categories/index.ts";
import { expensesRoutes } from "./modules/expenses/index.ts";
import { usersRoutes } from "./modules/users/index.ts";
import type { Config } from "./shared/config.ts";
import { AppError } from "./shared/errors.ts";
import { logger } from "./shared/logger.ts";

export function buildApp(config: Config) {
  const app = Fastify({
    loggerInstance: logger as FastifyBaseLogger,
    genReqId: genRequestId,
    // свої логи запиту пишемо в хуках, там уже є bpId
    logController: new LogController({ disableRequestLogging: true }),
  });

  registerRequestContext(app);

  app.setErrorHandler((err: FastifyError, _req, reply) => {
    if (err instanceof AppError) {
      logger.warn({ code: err.code }, err.message);
      return reply.status(err.statusCode).send({ error: err.code, message: err.message });
    }
    if (err.validation) {
      return reply.status(400).send({ error: "VALIDATION", message: err.message });
    }
    // помилки самого Fastify (кривий JSON, порожнє тіло) - це 4xx клієнта, не 500
    if (err.statusCode && err.statusCode < 500) {
      logger.warn({ code: err.code }, err.message);
      return reply.status(err.statusCode).send({ error: "BAD_REQUEST", message: err.message });
    }
    logger.error({ err }, "unhandled error");
    return reply.status(500).send({ error: "INTERNAL", message: "internal error" });
  });

  app.get("/health", async () => ({ status: "ok" }));
  app.get("/version", async () => ({ sha: config.gitSha }));
  // /health - процес живий, /ready - ще й БД відповідає
  app.get("/ready", async () => {
    await query("ready", (sql) => sql`select 1`);
    return { status: "ready" };
  });

  app.register(usersRoutes);
  app.register(categoriesRoutes);
  app.register(expensesRoutes);

  return app;
}
