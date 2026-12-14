import { describe, expect, it } from "vitest";
import { isPgError, isTransient, isUnavailable, mapConstraint, PG } from "../../src/db/errors.ts";

describe("isPgError", () => {
  it("збігається код", () => {
    expect(isPgError({ code: PG.UNIQUE }, PG.UNIQUE)).toBe(true);
  });

  it("інший код", () => {
    expect(isPgError({ code: PG.UNIQUE }, PG.FOREIGN_KEY)).toBe(false);
  });

  it("код і обмеження збігаються", () => {
    expect(isPgError({ code: PG.UNIQUE, constraint_name: "a" }, PG.UNIQUE, "a")).toBe(true);
  });

  it("без обмеження в запиті підходить будь-яке обмеження помилки", () => {
    expect(isPgError({ code: PG.UNIQUE, constraint_name: "any" }, PG.UNIQUE)).toBe(true);
  });

  it("код збігся, обмеження ні", () => {
    expect(isPgError({ code: PG.UNIQUE, constraint_name: "b" }, PG.UNIQUE, "a")).toBe(false);
  });

  it.each([null, undefined, "23505", 23505])("не об'єкт: %s", (value) => {
    expect(isPgError(value, PG.UNIQUE)).toBe(false);
  });
});

describe("isTransient", () => {
  it.each([PG.SERIALIZATION, PG.DEADLOCK])("%s - тимчасова", (code) => {
    expect(isTransient({ code })).toBe(true);
  });

  it.each([PG.UNIQUE, "ECONNREFUSED", undefined])("%s - ні", (code) => {
    expect(isTransient({ code })).toBe(false);
  });
});

describe("isUnavailable", () => {
  it.each([
    "ECONNREFUSED",
    "ECONNRESET",
    "ETIMEDOUT",
    "CONNECT_TIMEOUT",
    "CONNECTION_CLOSED",
    "08006",
    "08001",
    "57P01",
    "57P03",
  ])("%s - БД недоступна", (code) => {
    expect(isUnavailable({ code })).toBe(true);
  });

  it.each(["23505", "40001", "57P02", "X08006"])("%s - не недоступність", (code) => {
    expect(isUnavailable({ code })).toBe(false);
  });

  it.each([null, undefined, {}, { code: 8006 }])("без рядкового коду: %s", (value) => {
    expect(isUnavailable(value)).toBe(false);
  });
});

describe("mapConstraint", () => {
  const map = mapConstraint({ a_key: () => new RangeError("mapped") });

  it("відоме обмеження -> своя помилка", () => {
    expect(() => map({ code: PG.UNIQUE, constraint_name: "a_key" })).toThrow(RangeError);
  });

  it("невідоме обмеження -> та сама помилка далі", () => {
    const original = { code: PG.UNIQUE, constraint_name: "other" };
    expect(() => map(original)).toThrow(expect.objectContaining({ constraint_name: "other" }));
  });

  it("без обмеження -> та сама помилка далі", () => {
    const original = new Error("boom");
    expect(() => map(original)).toThrow(original);
  });

  it("null кидається як є, без TypeError", () => {
    let caught: unknown = "nothing";
    try {
      map(null);
    } catch (err) {
      caught = err;
    }
    expect(caught).toBeNull();
  });
});
