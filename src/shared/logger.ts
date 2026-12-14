import { pino } from "pino";
import { getContext } from "./context.ts";

export const logger = pino({
  level: process.env.LOG_LEVEL ?? "info",
  mixin() {
    const ctx = getContext();
    return ctx ? { bpId: ctx.bpId, userId: ctx.userId } : {};
  },
});
