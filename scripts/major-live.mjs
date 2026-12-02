#!/usr/bin/env node
// Live mode for match days: every few minutes, refresh the Major's matches
// from Liquipedia (2 requests) and rebuild the page data. The /major page
// polls for the new data by itself, so no dev-server restart is needed.
// Stops on the first rate-limit response. Ctrl+C to stop.
//
// Usage: npm run major:live [-- --interval 180] [-- --once]
import { spawn } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const opt = (name, fallback) => (args.includes(`--${name}`) ? args[args.indexOf(`--${name}`) + 1] : fallback);
// 2 requests per round: the default 3 minutes is ~40 requests an hour.
const INTERVAL_S = Math.max(60, Number(opt("interval", "180")));
const ONCE = args.includes("--once");

function run(cmd, cmdArgs) {
  return new Promise((resolve) => {
    const child = spawn(cmd, cmdArgs, { cwd: ROOT, stdio: ["ignore", "pipe", "inherit"] });
    let out = "";
    child.stdout.on("data", (d) => (out += d));
    child.on("close", (code) => resolve({ code: code ?? 1, out }));
  });
}

async function tick() {
  const fetched = await run(process.execPath, ["--env-file-if-exists=.env.local", "scripts/major-fetch.mjs", "--live"]);
  process.stdout.write(fetched.out);
  if (fetched.code === 2) return false; // rate limited
  if (fetched.code !== 0) return true; // transient failure: try again next round
  const built = await run(process.execPath, ["--disable-warning=MODULE_TYPELESS_PACKAGE_JSON", "scripts/major-build.mts"]);
  const line = built.out.split("\n").find((l) => l.startsWith("Wrote"));
  if (line) console.log("  " + line);
  return true;
}

async function main() {
  console.log(`Live mode: refreshing every ${INTERVAL_S}s${ONCE ? " (once)" : ""}. Ctrl+C to stop.`);
  for (;;) {
    const keepGoing = await tick();
    if (!keepGoing) {
      console.error("Stopped: Liquipedia rate limit reached. Wait a while before starting again.");
      process.exitCode = 2;
      return;
    }
    if (ONCE) return;
    await new Promise((r) => setTimeout(r, INTERVAL_S * 1000));
  }
}

main();
