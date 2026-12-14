import Fastify, { type FastifyError } from "fastify";
import { categoriesRoutes } from "./modules/categories/index.ts";
import { expensesRoutes } from "./modules/expenses/index.ts";
import { usersRoutes } from "./modules/users/index.ts";
import type { Config } from "./shared/config.ts";
import { AppError } from "./shared/errors.ts";

export function buildApp(config: Config) {
  const app = Fastify({ logger: { level: config.logLevel } });

  app.setErrorHandler((err: FastifyError, req, reply) => {
    if (err instanceof AppError) {
      return reply.status(err.statusCode).send({ error: err.code, message: err.message });
    }
    if (err.validation) {
      return reply.status(400).send({ error: "VALIDATION", message: err.message });
    }
    req.log.error(err);
    return reply.status(500).send({ error: "INTERNAL", message: "internal error" });
  });

  app.get("/health", async () => ({ status: "ok" }));
  app.get("/version", async () => ({ sha: config.gitSha }));

  app.register(usersRoutes);
  app.register(categoriesRoutes);
  app.register(expensesRoutes);

  return app;
}
