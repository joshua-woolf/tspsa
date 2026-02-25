import { readdir } from "node:fs/promises";
import { join, resolve } from "node:path";
import { runSingle } from "./server/runner";
import { DEFAULT_PARAMS } from "./server/types";
import type { AlgorithmParams, CoolingSchedule, MutationMode, LogEntry } from "./server/types";

const PORT = 3000;
const DATA_DIR = resolve(import.meta.dir, "../data");
const PUBLIC_DIR = resolve(import.meta.dir, "public");

// Static file routes: URL path → filename in public/
const STATIC: Record<string, string> = {
  "/": "index.html",
  "/index.html": "index.html",
  "/style.css": "style.css",
  "/app.js": "app.js",
};

const containsPathSeparator = (name: string) => name.includes("/") || name.includes("\\");

async function listDataFiles(): Promise<string[]> {
  const entries = await readdir(DATA_DIR);
  return entries.filter((f) => f.endsWith(".tsp")).sort();
}

/**
 * Creates a Server-Sent Events response that streams data via a caller-supplied
 * function. The `send` callback can be called any number of times; the stream
 * is closed (and errors caught) automatically.
 */
function sseResponse(
  produce: (send: (event: string, data: unknown) => void) => void,
): Response {
  const encoder = new TextEncoder();
  let closed = false;

  const stream = new ReadableStream({
    start(controller) {
      const send = (event: string, data: unknown) => {
        if (closed) return;
        try {
          controller.enqueue(
            encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`),
          );
        } catch {
          closed = true;
        }
      };

      // Defer execution so the Response is returned before the algorithm blocks.
      setTimeout(() => {
        try {
          produce(send);
        } catch (err) {
          send("error", { error: err instanceof Error ? err.message : "Unknown error" });
        } finally {
          if (!closed) {
            closed = true;
            try { controller.close(); } catch { /* already closed by client disconnect */ }
          }
        }
      }, 0);
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
    },
  });
}

Bun.serve({
  port: PORT,
  idleTimeout: 0, // disable timeout — algorithms can run for minutes
  async fetch(req) {
    const { pathname } = new URL(req.url);

    // Static files
    if (STATIC[pathname]) {
      return new Response(Bun.file(join(PUBLIC_DIR, STATIC[pathname])));
    }

    // GET /api/files — list available TSP datasets
    if (pathname === "/api/files" && req.method === "GET") {
      return Response.json(await listDataFiles());
    }

    // POST /api/run — run one algorithm combination, streamed as SSE
    if (pathname === "/api/run" && req.method === "POST") {
      const { dataFile, coolingSchedule, mutationMode, params: rawParams } = await req.json() as {
        dataFile:        string;
        coolingSchedule: CoolingSchedule;
        mutationMode:    MutationMode;
        params?:         Partial<AlgorithmParams>;
      };
      const params: AlgorithmParams = { ...DEFAULT_PARAMS, ...rawParams };

      if (containsPathSeparator(dataFile)) {
        return Response.json({ error: "Invalid file name" }, { status: 400 });
      }

      const tspFile = Bun.file(join(DATA_DIR, dataFile));
      if (!(await tspFile.exists())) {
        return Response.json({ error: "File not found" }, { status: 404 });
      }

      const content = await tspFile.text();
      let lastProgressIteration = 0;

      return sseResponse((send) => {
        const result = runSingle(content, dataFile, coolingSchedule, mutationMode, params,
          (entry: LogEntry) => {
            if (entry.iteration - lastProgressIteration >= 10_000) {
              send("progress", entry);
              lastProgressIteration = entry.iteration;
            }
          },
        );
        send("result", result);
      });
    }

    return new Response("Not Found", { status: 404 });
  },
});

console.log(`TSPSA server running at http://localhost:${PORT}`);
