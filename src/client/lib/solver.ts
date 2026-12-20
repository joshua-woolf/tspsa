import type { LogEntry, RunEvent, RunRequest, RunResult } from "../../server/types";

export async function listFiles(signal: AbortSignal): Promise<string[]> {
  const response = await fetch("/api/files", { signal });
  if (!response.ok) throw new Error("Could not load datasets.");
  const files: string[] = await response.json();
  if (!files.length) throw new Error("No datasets available.");
  return files;
}

// The server sends one JSON data line per event. Network chunks can split
// either a UTF-8 character or the blank line between events.
export async function readResult(
  response: Response,
  onProgress: (entry: LogEntry) => void,
): Promise<RunResult> {
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    throw new Error(body?.error ?? `Solver request failed (${response.status})`);
  }
  if (!response.body) throw new Error("No solver response.");
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = "";
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) throw new Error("Connection closed before the solver finished.");
      buffer += value;
      let boundary;
      while ((boundary = buffer.indexOf("\n\n")) >= 0) {
        const [eventLine, dataLine] = buffer.slice(0, boundary).split("\n");
        buffer = buffer.slice(boundary + 2);
        const message: RunEvent = {
          event: eventLine.slice(7) as RunEvent["event"],
          data: JSON.parse(dataLine.slice(6)),
        };
        switch (message.event) {
          case "progress": onProgress(message.data); break;
          case "result": return message.data;
          case "error": throw new Error(message.data.error);
        }
      }
    }
  } finally {
    reader.releaseLock();
  }
}

export async function runSolver(job: RunRequest, signal: AbortSignal, progress: (entry: LogEntry) => void) {
  const response = await fetch("/api/run?sampled=1", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(job),
    signal,
  });
  return readResult(response, progress);
}

export const distance = (value: number) =>
  value.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const count = (value: number) => value.toLocaleString("en-US");
