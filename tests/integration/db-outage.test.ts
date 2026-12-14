import { afterAll, beforeAll, describe, expect, inject, it } from "vitest";
import { buildApp } from "../../src/app.ts";
import { closeDb, initDb } from "../../src/db/client.ts";
import { loadConfig } from "../../src/shared/config.ts";
import { startTcpProxy, type TcpProxy } from "../setup/tcp-proxy.ts";

let proxy: TcpProxy;
const app = buildApp(loadConfig({ GIT_SHA: "test" }));

beforeAll(async () => {
  const real = new URL(inject("databaseUrl"));
  proxy = await startTcpProxy(real.hostname, Number(real.port));
  const viaProxy = new URL(real);
  viaProxy.hostname = "127.0.0.1";
  viaProxy.port = String(proxy.port);
  await initDb(viaProxy.toString());
  await app.ready();
});

afterAll(async () => {
  await app.close();
  await closeDb();
  await proxy.stop();
});

async function ready() {
  const started = performance.now();
  const res = await app.inject({ method: "GET", url: "/ready" });
  return { status: res.statusCode, ms: performance.now() - started };
}

describe("БД зникає і повертається", () => {
  it("/ready: 200 -> 503 швидко -> знову 200 без рестарту", async () => {
    expect((await ready()).status).toBe(200);

    await proxy.stop();
    const down = await ready();
    expect(down.status).toBe(503);
    expect(down.ms).toBeLessThan(6000);

    await proxy.start();
    expect((await ready()).status).toBe(200);
  });
});
