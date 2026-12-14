import { describe, expect, it } from "vitest";
import { genRequestId } from "../../src/http/request-context.ts";
import { currentUserId, runWithContext } from "../../src/shared/context.ts";
import { UnauthorizedError } from "../../src/shared/errors.ts";
import { contextFields } from "../../src/shared/logger.ts";

describe("контекст запиту", () => {
  it("currentUserId поза запитом -> 401", () => {
    expect(() => currentUserId()).toThrow(UnauthorizedError);
  });

  it("currentUserId без користувача -> 401", () => {
    runWithContext({ bpId: "bp-1", userId: null }, () => {
      expect(() => currentUserId()).toThrow(UnauthorizedError);
    });
  });

  it("currentUserId повертає користувача з контексту", () => {
    runWithContext({ bpId: "bp-1", userId: 7 }, () => {
      expect(currentUserId()).toBe(7);
    });
  });

  it("контекст живе через await", async () => {
    await runWithContext({ bpId: "bp-2", userId: 3 }, async () => {
      await new Promise((r) => setTimeout(r, 5));
      expect(contextFields()).toEqual({ bpId: "bp-2", userId: 3 });
    });
  });

  it("логер додає bpId у запиті і нічого поза ним", () => {
    expect(contextFields()).toEqual({});
    runWithContext({ bpId: "bp-3", userId: null }, () => {
      expect(contextFields()).toEqual({ bpId: "bp-3", userId: null });
    });
  });
});

describe("genRequestId", () => {
  it("бере коректний X-Request-Id клієнта", () => {
    expect(genRequestId({ headers: { "x-request-id": "client-req-0001" } })).toBe(
      "client-req-0001",
    );
  });

  it.each([
    ["короткий", "abc"],
    ["з пробілом", "bad id 12345"],
    ["задовгий", "a".repeat(65)],
  ])("%s замінюється на UUID", (_name, value) => {
    const id = genRequestId({ headers: { "x-request-id": value } });
    expect(id).not.toBe(value);
    expect(id).toMatch(/^[0-9a-f-]{36}$/);
  });

  it("без заголовка - UUID", () => {
    expect(genRequestId({ headers: {} })).toMatch(/^[0-9a-f-]{36}$/);
  });
});
