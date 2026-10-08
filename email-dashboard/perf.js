// Local performance metrics for Inbox x Jev. Zero dependencies, in memory, metadata only.
// Never records email subjects, bodies, addresses, URLs with query strings, or keys.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { monitorEventLoopDelay } from "node:perf_hooks";

const SLOW_REQUEST_MS = 1000;
const RING = 500;            // samples kept per route / target
const SAMPLE_EVERY_MS = 30000;
const SAMPLES_KEPT = 120;    // 1 hour of process samples
const LOG_MAX_BYTES = 5 * 1024 * 1024;

let logFile = null;
const routes = new Map();    // "GET /api/state" -> { ms: [], count, errors }
const outbound = new Map();  // "jev" | "page" | "oembed" -> { ms: [], count, errors }
const samples = [];
const startedAt = Date.now();
const loop = monitorEventLoopDelay({ resolution: 20 });

function bucket(map, key) {
  let b = map.get(key);
  if (!b) { b = { ms: [], count: 0, errors: 0 }; map.set(key, b); }
  return b;
}
function push(b, ms, failed) {
  b.count++;
  if (failed) b.errors++;
  b.ms.push(ms);
  if (b.ms.length > RING) b.ms.shift();
}
function pct(arr, p) {
  if (!arr.length) return 0;
  const s = [...arr].sort((a, b) => a - b);
  return Math.round(s[Math.min(s.length - 1, Math.ceil((p / 100) * s.length) - 1)]);
}
function summarize(map) {
  const out = {};
  for (const [k, b] of map) out[k] = { count: b.count, errors: b.errors, p50: pct(b.ms, 50), p95: pct(b.ms, 95), max: b.ms.length ? Math.round(Math.max(...b.ms)) : 0 };
  return out;
}
function log(entry) {
  if (!logFile) return;
  try {
    try { if (fs.statSync(logFile).size > LOG_MAX_BYTES) fs.renameSync(logFile, logFile + ".1"); } catch {}
    fs.appendFileSync(logFile, JSON.stringify({ t: new Date().toISOString(), ...entry }) + "\n");
  } catch {}
}

// Route label: API paths by name, everything else is static so file names don't explode the map.
const label = (req, pathname) => `${req.method} ${pathname.startsWith("/api/") ? pathname : "static"}`;

// Call at the top of the request handler. Records on response finish.
export function trackRequest(req, res, pathname) {
  const t0 = process.hrtime.bigint();
  res.on("close", () => {
    const ms = Number(process.hrtime.bigint() - t0) / 1e6;
    const key = label(req, pathname);
    const failed = res.statusCode >= 500 || !res.writableFinished;
    push(bucket(routes, key), ms, failed);
    if (ms > SLOW_REQUEST_MS) log({ type: "slow_request", route: key, status: res.statusCode, ms: Math.round(ms) });
  });
}

// Wrap an outbound call. fn returns a fetch Response (or throws). Non-2xx counts as an error.
export async function timed(target, fn) {
  const t0 = Date.now();
  let failed = true;
  try {
    const res = await fn();
    failed = !(res && res.ok);
    return res;
  } finally {
    push(bucket(outbound, target), Date.now() - t0, failed);
  }
}

export function snapshot() {
  const mem = process.memoryUsage();
  return {
    uptimeSec: Math.round((Date.now() - startedAt) / 1000),
    routes: summarize(routes),
    outbound: summarize(outbound),
    process: {
      rssMB: Math.round(mem.rss / 1048576),
      heapUsedMB: Math.round(mem.heapUsed / 1048576),
      loopLagP95Ms: Math.round(loop.percentile(95) / 1e6),
      loopLagMaxMs: Math.round(loop.max / 1e6),
      loadAvg: os.loadavg(),
    },
    samples,
  };
}

export function startPerf(dataDir) {
  logFile = path.join(dataDir, "perf.log");
  loop.enable();
  const timer = setInterval(() => {
    const mem = process.memoryUsage();
    const s = { t: Date.now(), rssMB: Math.round(mem.rss / 1048576), heapUsedMB: Math.round(mem.heapUsed / 1048576), loopLagP95Ms: Math.round(loop.percentile(95) / 1e6) };
    samples.push(s);
    if (samples.length > SAMPLES_KEPT) samples.shift();
    log({ type: "sample", ...s });
    loop.reset();
  }, SAMPLE_EVERY_MS);
  timer.unref();
}
