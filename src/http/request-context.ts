import { randomUUID } from "node:crypto";
import type { FastifyInstance, FastifyRequest } from "fastify";
import { runWithContext } from "../shared/context.ts";
import { logger } from "../shared/logger.ts";

const REQUEST_ID_RE = /^[A-Za-z0-9-]{8,64}$/;

// якщо клієнт прислав свій X-Request-Id - беремо його, щоб склеїти логи з його боку
export function genRequestId(req: { headers: FastifyRequest["headers"] }): string {
  const fromClient = req.headers["x-request-id"];
  return typeof fromClient === "string" && REQUEST_ID_RE.test(fromClient)
    ? fromClient
    : randomUUID();
}

function parseUserId(raw: string | string[] | undefined): number | null {
  const id = Number(raw);
  return typeof raw === "string" && Number.isInteger(id) && id > 0 ? id : null;
}

export function registerRequestContext(app: FastifyInstance) {
  app.addHook("onRequest", (req, reply, done) => {
    reply.header("x-request-id", req.id);
    runWithContext({ bpId: req.id, userId: parseUserId(req.headers["x-user-id"]) }, () => {
      logger.info({ method: req.method, url: req.url }, "request start");
      done();
    });
  });

  app.addHook("onResponse", (req, reply, done) => {
    logger.info(
      { method: req.method, url: req.url, status: reply.statusCode, ms: reply.elapsedTime },
      "request done",
    );
    done();
  });
}
