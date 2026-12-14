import { AsyncLocalStorage } from "node:async_hooks";
import { UnauthorizedError } from "./errors.ts";

export type RequestContext = {
  // business-process ID, він же X-Request-Id
  bpId: string;
  userId: number | null;
};

const storage = new AsyncLocalStorage<RequestContext>();

export function runWithContext<T>(ctx: RequestContext, fn: () => T): T {
  return storage.run(ctx, fn);
}

export function getContext(): RequestContext | undefined {
  return storage.getStore();
}

export function currentUserId(): number {
  const userId = storage.getStore()?.userId;
  if (!userId) {
    throw new UnauthorizedError();
  }
  return userId;
}
