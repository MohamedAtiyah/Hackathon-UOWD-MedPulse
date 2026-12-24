// UI smoke test: boots the production build and checks what each screen renders.
// Needs `npm run build` and a seeded database. No browser, so clicks are not covered.
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { spawn, type ChildProcess } from "node:child_process";

const PORT = 3199;
const url = (path: string) => `http://127.0.0.1:${PORT}${path}`;
let server: ChildProcess;

before(async () => {
  server = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-p", String(PORT)], { stdio: "ignore" });
  for (let i = 0; i < 60; i++) {
    if (server.exitCode !== null) throw new Error("next start exited: run `npm run build` first, and free port 3199");
    if (await fetch(url("/")).then((r) => r.ok, () => false)) return;
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error("server did not start");
});
after(() => server.kill());

async function page(path: string, ...expected: string[]) {
  const res = await fetch(url(path));
  assert.equal(res.status, 200, path);
  const html = await res.text();
  for (const text of ["Clinical decision support, not a diagnosis.", ...expected]) assert.ok(html.includes(text), `${path} is missing "${text}"`);
}

test("command centre lists patients and links to admit", () => page("/", "Command Centre", "Harold Brennan", 'href="/patients/new"'));
test("triage studio shows the form", () => page("/agent", "Example scenarios", "Run triage agent"));
test("insights shows cohorts", () => page("/insights", "Outcomes Insights", "COPD Exacerbation"));
test("admit form has its fields", () => page("/patients/new", 'name="name"', 'name="lactate"'));
test("patient record renders", async () => {
  const [first] = (await (await fetch(url("/api/patients"))).json()) as { id: string; name: string }[];
  await page(`/patients/${first.id}`, first.name, "Live diagnostic flags");
});
