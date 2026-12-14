import Fastify, { type FastifyBaseLogger, type FastifyError, LogController } from "fastify";
import { ping } from "./db/client.ts";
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
    if (err.statusCode && err.statusCode < 500) {
      logger.warn({ code: err.code }, err.message);
      return reply.status(err.statusCode).send({ error: "BAD_REQUEST", message: err.message });
    }
    logger.error({ err }, "unhandled error");
    return reply.status(500).send({ error: "INTERNAL", message: "internal error" });
  });

  app.get("/health", async () => ({ status: "ok" }));
  app.get("/version", async () => ({ sha: config.gitSha }));
  app.get("/ready", async () => {
    await ping();
    return { status: "ready" };
  });

  app.register(usersRoutes);
  app.register(categoriesRoutes);
  app.register(expensesRoutes);

  return app;
}
