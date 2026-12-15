import { type ChildProcess, spawn } from "node:child_process";
import { once } from "node:events";
import { afterAll, beforeAll, describe, expect, inject, it } from "vitest";

let server: ChildProcess;
let base = "";
const logLines: string[] = [];

beforeAll(async () => {
  server = spawn(process.execPath, ["src/server.ts"], {
    env: {
      ...process.env,
      DATABASE_URL: inject("databaseUrl"),
      PORT: "0",
      HOST: "127.0.0.1",
      LOG_LEVEL: "info",
      GIT_SHA: "e2e-sha",
    },
    stdio: ["ignore", "pipe", "pipe"],
  });

  base = await new Promise<string>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("server did not start")), 15_000);
    let buffer = "";
    server.stdout?.on("data", (chunk: Buffer) => {
      buffer += chunk.toString();
      const lines = buffer.split("\n");
      buffer = lines.pop() ?? "";
      for (const line of lines) {
        logLines.push(line);
        const match = line.match(/Server listening at (http:\/\/127\.0\.0\.1:\d+)/);
        if (match?.[1]) {
          clearTimeout(timer);
          resolve(match[1]);
        }
      }
    });
    server.on("exit", (code) => reject(new Error(`server exited with ${code}`)));
  });
});

afterAll(async () => {
  if (server.exitCode === null) {
    server.kill("SIGTERM");
    await once(server, "exit");
  }
});

async function http(method: string, path: string, user?: number, body?: unknown, extra = {}) {
  const res = await fetch(`${base}${path}`, {
    method,
    headers: {
      ...(user ? { "x-user-id": String(user) } : {}),
      ...(body ? { "content-type": "application/json" } : {}),
      ...extra,
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  const text = await res.text();
  return { status: res.status, body: text ? JSON.parse(text) : null, headers: res.headers };
}

describe("e2e: справжній процес сервера", () => {
  it("health, ready, version", async () => {
    expect((await http("GET", "/health")).status).toBe(200);
    expect((await http("GET", "/ready")).status).toBe(200);
    expect((await http("GET", "/version")).body).toEqual({ sha: "e2e-sha" });
  });

  it("сценарій користувача від реєстрації до звіту", async () => {
    const user = (await http("POST", "/users", undefined, { name: "E2E" })).body.id;
    const food = (await http("POST", "/categories", user, { name: "Їжа" })).body.id;
    const fun = (await http("POST", "/categories", user, { name: "Кіно" })).body.id;

    await http("POST", "/expenses", user, {
      categoryId: food,
      amount: 4500,
      spentAt: "2026-11-02",
    });
    await http("POST", "/expenses", user, {
      categoryId: fun,
      amount: 25000,
      spentAt: "2026-11-10",
    });
    await http("POST", "/expenses", user, {
      categoryId: food,
      amount: 3200,
      spentAt: "2026-11-11",
    });

    const report = await http("GET", "/reports/monthly?month=2026-11", user, undefined, {
      "x-request-id": "e2e-report-0001",
    });
    expect(report.status).toBe(200);
    expect(report.headers.get("x-request-id")).toBe("e2e-report-0001");
    expect(report.body).toEqual([
      { categoryId: fun, categoryName: "Кіно", total: 25000 },
      { categoryId: food, categoryName: "Їжа", total: 7700 },
    ]);
  });

  it("у лозі весь запит знаходиться за bpId, разом з SQL", async () => {
    await new Promise((r) => setTimeout(r, 100));
    const lines = logLines
      .filter((l) => l.includes("e2e-report-0001"))
      .map((l) => JSON.parse(l) as { bpId: string; msg: string; db?: string });
    const messages = lines.map((l) => l.db ?? l.msg);
    expect(messages[0]).toBe("request start");
    expect(messages.at(-1)).toBe("request done");
    expect(messages.slice(1, -1).sort()).toEqual([
      "categories.namesByUser",
      "expenses.sumByCategory",
    ]);
    expect(lines.every((l) => l.bpId === "e2e-report-0001")).toBe(true);
  });

  it("SIGTERM - сервер закривається чисто", async () => {
    server.kill("SIGTERM");
    const [code] = await once(server, "exit");
    expect(code).toBe(0);
  });
});
