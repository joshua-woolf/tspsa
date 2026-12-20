import { readdir } from "node:fs/promises";
import { join, resolve } from "node:path";
import { CoolingSchedule, DEFAULT_PARAMS, MutationMode, type RunEvent, type RunRequest } from "./server/types";

const PORT = Number(process.env.PORT ?? 3000);
const DATA_DIR = resolve(import.meta.dir, "../data");
const DIST_DIR = resolve(import.meta.dir, "../dist");

async function listDataFiles() {
  const entries = await readdir(DATA_DIR);
  return entries.filter((f) => f.endsWith(".tsp")).sort();
}

// Keep CPU work off Bun's HTTP thread so the browser can receive progress
// and disconnecting a client can stop its computation.
function streamRun(job: RunRequest, content: string, sampled: boolean, signal: AbortSignal) {
  const worker = new Worker(new URL("./server/worker.ts", import.meta.url));
  const encoder = new TextEncoder();
  let stopped = false;
  function stop() {
    if (stopped) return;
    stopped = true;
    signal.removeEventListener("abort", stop);
    worker.terminate();
  }

  const stream = new ReadableStream({
    start(controller) {
      function send({ event, data }: RunEvent) {
        if (stopped) return;
        controller.enqueue(encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`));
        if (event !== "progress") {
          controller.close();
          stop();
        }
      }
      worker.onmessage = (e: MessageEvent<RunEvent>) => send(e.data);
      worker.onerror = () => send({ event: "error", data: { error: "Solver worker failed" } });
      if (signal.aborted) return stop();
      signal.addEventListener("abort", stop, { once: true });
      worker.postMessage({ ...job, content, sampled });
    },
    cancel: stop,
  });

  return new Response(stream, {
    headers: { "Content-Type": "text/event-stream", "Cache-Control": "no-cache" },
  });
}

Bun.serve({
  port: PORT,
  idleTimeout: 0,
  async fetch(req) {
    const { pathname, searchParams } = new URL(req.url);
    if (pathname === "/api/files" && req.method === "GET") {
      return Response.json(await listDataFiles());
    }

    if (pathname === "/api/run" && req.method === "POST") {
      const body = await req.json().catch(() => null) as Partial<RunRequest> | null;
      const { dataFile, coolingSchedule, mutationMode } = body ?? {};
      if (typeof dataFile !== "string" || /[\\/]/.test(dataFile) || !dataFile.endsWith(".tsp")) {
        return Response.json({ error: "Invalid file name" }, { status: 400 });
      }
      const params = { ...DEFAULT_PARAMS, ...body?.params };
      if (!coolingSchedule || !Object.values(CoolingSchedule).includes(coolingSchedule)
        || mutationMode === undefined || !Object.values(MutationMode).includes(mutationMode)
        || !Object.values(params).every(Number.isFinite)
        || !Number.isSafeInteger(params.maxIterations) || params.maxIterations < 1
        || !Number.isSafeInteger(params.maxStagnant) || params.maxStagnant < 1
        || params.maxTemperature <= 0) {
        return Response.json({ error: "Invalid solver settings" }, { status: 400 });
      }
      const file = Bun.file(join(DATA_DIR, dataFile));
      if (!(await file.exists())) {
        return Response.json({ error: "File not found" }, { status: 404 });
      }
      return streamRun({ dataFile, coolingSchedule, mutationMode, params },
        await file.text(), searchParams.get("sampled") === "1", req.signal);
    }

    const path = pathname === "/" ? "/index.html" : pathname;
    if (path === "/index.html" || /^\/assets\/[\w.-]+$/.test(path)) {
      const file = Bun.file(join(DIST_DIR, path));
      if (await file.exists()) return new Response(file);
    }
    return new Response("Not Found", { status: 404 });
  },
});

console.log(`TSPSA server running at http://localhost:${PORT}`);
