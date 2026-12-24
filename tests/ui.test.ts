// UI tests: boot the production build, check what each screen renders, then click through admit → triage.
// Needs `npm run build`, a seeded database and Google Chrome (CHROME_PATH to override).
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { spawn, type ChildProcess } from "node:child_process";
import { prisma } from "../src/lib/db";
import { openBrowser } from "./browser";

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

test("admit a patient, then triage them by clicking through", { timeout: 90_000 }, async () => {
  const name = `UI Test ${Date.now()}`;
  const browser = await openBrowser();
  // React must have attached its handlers, or a click does a plain browser submit.
  const ready = (sel: string) => `Object.keys(document.querySelector('${sel}') ?? {}).some((k) => k.startsWith("__reactProps"))`;
  try {
    await browser.goto(url("/patients/new"));
    await browser.until(ready("form"));
    await browser.evaluate(`
      for (const [field, value] of [["name", "${name}"], ["age", "61"], ["lactate", "4.5"]]) document.querySelector('[name="' + field + '"]').value = value;
      document.querySelector('form button[type="submit"]').click();`);
    await browser.until(`/^\\/patients\\/(?!new)/.test(location.pathname) && document.body.innerText.includes("Severe hyperlactatemia")`);

    await browser.evaluate(`[...document.querySelectorAll("a")].find((a) => a.textContent === "Run triage agent" && a.offsetParent).click()`);
    await browser.until(`location.pathname === "/agent" && ${ready("#text")}`);
    await browser.evaluate(`
      const box = document.querySelector("#text");
      Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value").set.call(box, "Crushing chest pain and sweating");
      box.dispatchEvent(new Event("input", { bubbles: true }));`);
    await browser.until(`!document.querySelector('form button[type="submit"]').disabled`);
    await browser.evaluate(`document.querySelector('form button[type="submit"]').click()`);
    await browser.until(`["Booked appointment", "Cardiology"].every((t) => document.body.innerText.includes(t))`);
  } finally {
    await browser.close();
    const where = { patient: { name } };
    await prisma.appointment.deleteMany({ where });
    await prisma.soapNote.deleteMany({ where });
    await prisma.triageSession.deleteMany({ where });
    await prisma.patient.deleteMany({ where: { name } });
    await prisma.$disconnect();
  }
});
