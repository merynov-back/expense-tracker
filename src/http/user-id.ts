import type { FastifyRequest } from "fastify";
import { UnauthorizedError } from "../shared/errors.ts";

// справжньої авторизації поки нема, користувач приходить у заголовку
export function getUserId(req: FastifyRequest): number {
  const raw = req.headers["x-user-id"];
  const id = Number(raw);
  if (!raw || !Number.isInteger(id) || id <= 0) {
    throw new UnauthorizedError();
  }
  return id;
}
