import { createReadStream } from "node:fs";
import { readdir, readFile } from "node:fs/promises";
import { createInterface } from "node:readline";

const label = process.argv[2] ?? "baseline";
const dir = "reports/perf";
const out = (s: string) => process.stdout.write(`${s}\n`);

type Req = { route: string; db: number; total: number };
const open = new Map<string, number>();
const byReq = new Map<string, Req>();
const byQuery = new Map<string, { n: number; ms: number; rows: number }>();

const lines = createInterface({ input: createReadStream(`${dir}/${label}.log`) });
for await (const line of lines) {
  if (!line.startsWith("{")) continue;
  const e = JSON.parse(line);
  if (!e.bpId) continue;
  if (e.msg === "db query") {
    open.set(e.bpId, (open.get(e.bpId) ?? 0) + e.ms);
    const q = byQuery.get(e.db) ?? { n: 0, ms: 0, rows: 0 };
    q.n++;
    q.ms += e.ms;
    q.rows += e.rows ?? 0;
    byQuery.set(e.db, q);
  } else if (e.msg === "request done") {
    const route = `${e.method} ${String(e.url).split("?")[0]}`;
    byReq.set(e.bpId, { route, db: open.get(e.bpId) ?? 0, total: e.ms });
    open.delete(e.bpId);
  }
}

const routes = new Map<string, { n: number; db: number; total: number }>();
for (const r of byReq.values()) {
  const s = routes.get(r.route) ?? { n: 0, db: 0, total: 0 };
  s.n++;
  s.db += r.db;
  s.total += r.total;
  routes.set(r.route, s);
}

const round = (n: number) => Math.round(n * 100) / 100;
out("| Маршрут | запитів | середній час, мс | сума часу SQL, мс | SQL / запит |");
out("| --- | --- | --- | --- | --- |");
for (const [route, s] of [...routes].sort((a, b) => b[1].n - a[1].n)) {
  if (s.n < 10) continue;
  out(
    `| ${route} | ${s.n} | ${round(s.total / s.n)} | ${round(s.db / s.n)} | ${Math.round((100 * s.db) / s.total)}% |`,
  );
}

out("\n| Запит | разів | середній час, мс | рядків у середньому |");
out("| --- | --- | --- | --- |");
for (const [name, q] of [...byQuery].sort((a, b) => b[1].ms - a[1].ms)) {
  if (q.n < 10) continue;
  out(`| ${name} | ${q.n} | ${round(q.ms / q.n)} | ${Math.round(q.rows / q.n)} |`);
}

const profDir = `${dir}/prof-${label}`;
const files = await readdir(profDir).catch(() => [] as string[]);
const prof = files.find((f) => f.endsWith(".cpuprofile"));
if (prof) {
  type Node = { id: number; callFrame: { functionName: string; url: string; lineNumber: number } };
  const p: { nodes: Node[]; samples: number[]; timeDeltas: number[] } = JSON.parse(
    await readFile(`${profDir}/${prof}`, "utf8"),
  );
  const nodes = new Map(p.nodes.map((n) => [n.id, n]));
  const self = new Map<string, number>();
  let total = 0;
  p.samples.forEach((id, i) => {
    const dt = p.timeDeltas[i] ?? 0;
    total += dt;
    const f = nodes.get(id)?.callFrame;
    if (!f) return;
    const file = f.url.replace(/^.*node_modules\//, "").replace(/^.*\/dist\//, "dist/");
    const key = `${f.functionName || "(anonymous)"} ${file}:${f.lineNumber + 1}`;
    self.set(key, (self.get(key) ?? 0) + dt);
  });
  out("\n| Функція (self time) | частка CPU |");
  out("| --- | --- |");
  for (const [k, v] of [...self].sort((a, b) => b[1] - a[1]).slice(0, 15)) {
    out(`| ${k} | ${round((100 * v) / total)}% |`);
  }
}
