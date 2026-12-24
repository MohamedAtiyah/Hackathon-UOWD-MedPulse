// Just enough Chrome DevTools Protocol to click through a page, so the UI tests need no browser dependency.
import { spawn } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const MAC_CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function openBrowser() {
  const bin = process.env.CHROME_PATH ?? (existsSync(MAC_CHROME) ? MAC_CHROME : "google-chrome");
  const profile = mkdtempSync(join(tmpdir(), "medpulse-chrome-"));
  const args = ["--headless=new", "--no-first-run", "--disable-gpu", "--disable-dev-shm-usage", "--remote-debugging-port=0", `--user-data-dir=${profile}`, "about:blank"];
  if (process.env.CI) args.unshift("--no-sandbox"); // runner kernels block Chrome's sandbox; only localhost is loaded
  const proc = spawn(bin, args, { stdio: ["ignore", "ignore", "pipe"] });
  let failed: Error | undefined;
  let stderr = "";
  proc.on("error", (e) => (failed = e));
  proc.stderr.on("data", (d) => (stderr = (stderr + d).slice(-2000)));

  const portFile = join(profile, "DevToolsActivePort");
  for (let i = 0; !existsSync(portFile) || !readFileSync(portFile, "utf8").includes("\n"); i++) {
    if (failed || proc.exitCode !== null || i > 300) {
      proc.kill("SIGKILL"); // a live child keeps the test run open forever
      throw new Error(`Chrome did not start (${bin}). Set CHROME_PATH.\n${failed?.message ?? stderr}`);
    }
    await sleep(100);
  }
  const port = readFileSync(portFile, "utf8").split("\n")[0];
  const targets = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()) as { type: string; webSocketDebuggerUrl: string }[];
  const socket = new WebSocket(targets.find((t) => t.type === "page")!.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => ((socket.onopen = resolve), (socket.onerror = reject)));

  let nextId = 0;
  const waiting = new Map<number, (message: { result?: { result?: { value?: unknown } } }) => void>();
  socket.onmessage = (e) => {
    const message = JSON.parse(String(e.data));
    waiting.get(message.id)?.(message);
    waiting.delete(message.id);
  };
  const send = (method: string, params: object) =>
    new Promise<{ result?: { result?: { value?: unknown } } }>((resolve) => {
      waiting.set(++nextId, resolve);
      socket.send(JSON.stringify({ id: nextId, method, params }));
    });
  const evaluate = async (expression: string) => (await send("Runtime.evaluate", { expression, returnByValue: true })).result?.result?.value;

  return {
    goto: (url: string) => send("Page.navigate", { url }),
    evaluate,
    /** Poll until the expression is truthy; a page navigation in between is expected. */
    async until(expression: string) {
      for (let i = 0; i < 100; i++) {
        if (await evaluate(expression)) return;
        await sleep(100);
      }
      throw new Error(`timed out waiting for: ${expression}`);
    },
    async close() {
      socket.close();
      const exited = new Promise((r) => proc.once("exit", r));
      proc.kill();
      await exited;
      try {
        rmSync(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
      } catch {
        // Chrome's helpers can outlive the parent on Linux; a leftover temp profile must not fail the test.
      }
    },
  };
}
