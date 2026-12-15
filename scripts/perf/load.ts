import { mkdir, writeFile } from "node:fs/promises";
import autocannon from "autocannon";

const BASE = process.env.BASE ?? "http://localhost:3100";
const SECONDS = Number(process.env.LOAD_SECONDS ?? 15);
const REPEATS = Number(process.env.LOAD_REPEATS ?? 3);
const CONNECTIONS = Number(process.env.LOAD_CONNECTIONS ?? 10);
const LABEL = process.argv[2] ?? "run";
const out = (s: string) => process.stdout.write(`${s}\n`);
const MONTH = "2026-11";
const WRITE_DAY = "2026-10-15";

type Req = { method: "GET" | "POST"; path: string; headers: Record<string, string>; body?: string };

const randomUser = () => 1 + Math.floor(Math.random() * 2000);
const activeUser = () => 2001 + Math.floor(Math.random() * 20);

function list(user: number): Req {
  return {
    method: "GET",
    path: `/expenses?month=${MONTH}`,
    headers: { "x-user-id": String(user) },
  };
}

function report(user: number): Req {
  return {
    method: "GET",
    path: `/reports/monthly?month=${MONTH}`,
    headers: { "x-user-id": String(user) },
  };
}

function create(user: number): Req {
  return {
    method: "POST",
    path: "/expenses",
    headers: { "x-user-id": String(user), "content-type": "application/json" },
    body: JSON.stringify({
      categoryId: (user - 1) * 8 + 1,
      amount: 100 + Math.floor(Math.random() * 5000),
      spentAt: WRITE_DAY,
    }),
  };
}

function mix(): Req {
  const r = Math.random();
  if (r < 0.6) return list(randomUser());
  if (r < 0.85) return report(randomUser());
  return create(randomUser());
}

const scenarios: Record<string, () => Req> = {
  "S1 list": () => list(randomUser()),
  "S1 list (active user)": () => list(activeUser()),
  "S2 report": () => report(randomUser()),
  "S3 create": () => create(randomUser()),
  "MIX 60/25/15": mix,
};

type Row = {
  scenario: string;
  repeat: number;
  rps: number;
  p50: number;
  p90: number;
  p97: number;
  p99: number;
  max: number;
  errors: number;
  non2xx: number;
};

async function once(name: string, make: () => Req, repeat: number): Promise<Row> {
  const result = await autocannon({
    url: BASE,
    connections: CONNECTIONS,
    duration: SECONDS,
    requests: [{ setupRequest: (req: object) => ({ ...req, ...make() }) }],
  });
  return {
    scenario: name,
    repeat,
    rps: Math.round(result.requests.average),
    p50: result.latency.p50,
    p90: result.latency.p90,
    p97: result.latency.p97_5,
    p99: result.latency.p99,
    max: result.latency.max,
    errors: result.errors + result.timeouts,
    non2xx: result.non2xx,
  };
}

const only = process.env.SCENARIO;
const picked = Object.entries(scenarios).filter(([name]) => !only || name.startsWith(only));
const rows: Row[] = [];
for (const [name, make] of picked) {
  for (let i = 1; i <= REPEATS; i++) {
    const row = await once(name, make, i);
    rows.push(row);
    out(JSON.stringify(row));
  }
}

function spread(values: number[]): string {
  const min = Math.min(...values);
  const max = Math.max(...values);
  const mean = values.reduce((a, b) => a + b, 0) / values.length;
  return `${Math.round(mean * 10) / 10} (${min}..${max})`;
}

const lines = [
  `| Сценарій | RPS | p50, мс | p90, мс | p97.5, мс | p99, мс | помилки / не 2xx |`,
  `| --- | --- | --- | --- | --- | --- | --- |`,
];
for (const [name] of picked) {
  const r = rows.filter((x) => x.scenario === name);
  lines.push(
    `| ${name} | ${spread(r.map((x) => x.rps))} | ${spread(r.map((x) => x.p50))} | ${spread(r.map((x) => x.p90))} | ${spread(r.map((x) => x.p97))} | ${spread(r.map((x) => x.p99))} | ${r.reduce((a, x) => a + x.errors, 0)} / ${r.reduce((a, x) => a + x.non2xx, 0)} |`,
  );
}
const table = lines.join("\n");
out(`\n${table}`);

await mkdir("reports/perf", { recursive: true });
await writeFile(
  `reports/perf/${LABEL}.json`,
  JSON.stringify({ label: LABEL, seconds: SECONDS, connections: CONNECTIONS, rows }, null, 2),
);
await writeFile(`reports/perf/${LABEL}.md`, `${table}\n`);
