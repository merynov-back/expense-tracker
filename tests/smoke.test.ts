import { afterAll, describe, expect, it } from "vitest";
import { buildApp } from "../src/app.ts";
import { loadConfig } from "../src/shared/config.ts";

const app = buildApp(loadConfig({ GIT_SHA: "abc1234", LOG_LEVEL: "silent" }));

afterAll(() => app.close());

describe("smoke", () => {
  it("GET /health -> 200", async () => {
    const res = await app.inject({ method: "GET", url: "/health" });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({ status: "ok" });
  });

  it("GET /version віддає SHA з конфігу", async () => {
    const res = await app.inject({ method: "GET", url: "/version" });
    expect(res.json()).toEqual({ sha: "abc1234" });
  });

  it("без X-User-Id -> 401, а не 500", async () => {
    const res = await app.inject({ method: "GET", url: "/categories" });
    expect(res.statusCode).toBe(401);
  });
});
