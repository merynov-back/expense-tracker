import { pino } from "pino";
import { getContext } from "./context.ts";

export function contextFields(): Record<string, unknown> {
  const ctx = getContext();
  return ctx ? { bpId: ctx.bpId, userId: ctx.userId } : {};
}

export const logger = pino({
  level: process.env.LOG_LEVEL ?? "info",
  mixin: contextFields,
});
