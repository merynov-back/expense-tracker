import { describe, expect, it } from "vitest";
import { isFutureDate, monthRange, samePayload } from "../../src/modules/expenses/expense-rules.ts";

describe("monthRange", () => {
  it("звичайний місяць: від 1-го до 1-го наступного", () => {
    expect(monthRange("2026-03")).toEqual(["2026-03-01", "2026-04-01"]);
  });

  it("вересень -> жовтень з нулем попереду не губиться", () => {
    expect(monthRange("2026-09")).toEqual(["2026-09-01", "2026-10-01"]);
  });

  it("листопад -> грудень без зайвого нуля", () => {
    expect(monthRange("2026-11")).toEqual(["2026-11-01", "2026-12-01"]);
  });

  it("грудень переходить на січень наступного року", () => {
    expect(monthRange("2026-12")).toEqual(["2026-12-01", "2027-01-01"]);
  });
});

describe("isFutureDate", () => {
  const now = new Date("2026-12-14T23:30:00Z");

  it("сьогодні в UTC - не майбутнє", () => {
    expect(isFutureDate("2026-12-14", now)).toBe(false);
  });

  it("вже завтра в Києві (UTC+2), а в UTC ще сьогодні - не майбутнє", () => {
    expect(isFutureDate("2026-12-15", now)).toBe(false);
  });

  it("післязавтра - майбутнє", () => {
    expect(isFutureDate("2026-12-16", now)).toBe(true);
  });

  it("межа UTC+14: о 10:00 UTC наступна дата вже настала десь у світі", () => {
    expect(isFutureDate("2026-12-15", new Date("2026-12-14T09:59:59Z"))).toBe(true);
    expect(isFutureDate("2026-12-15", new Date("2026-12-14T10:00:00Z"))).toBe(false);
  });

  it("минуле - не майбутнє", () => {
    expect(isFutureDate("2020-01-01", now)).toBe(false);
  });

  it("без now бере поточний час", () => {
    expect(isFutureDate("2999-01-01")).toBe(true);
    expect(isFutureDate("2000-01-01")).toBe(false);
  });
});

describe("samePayload", () => {
  const saved = {
    id: 1,
    userId: 1,
    categoryId: 2,
    amount: 500,
    spentAt: "2026-12-01",
    note: null,
  };
  const input = { categoryId: 2, amount: 500, spentAt: "2026-12-01" };

  it("те саме тіло без note", () => {
    expect(samePayload(saved, input)).toBe(true);
  });

  it("note однакова", () => {
    expect(samePayload({ ...saved, note: "x" }, { ...input, note: "x" })).toBe(true);
  });

  it.each([
    ["categoryId", { categoryId: 3 }],
    ["amount", { amount: 501 }],
    ["spentAt", { spentAt: "2026-12-02" }],
    ["note", { note: "інша" }],
  ])("відрізняється %s", (_field, patch) => {
    expect(samePayload(saved, { ...input, ...patch })).toBe(false);
  });
});
