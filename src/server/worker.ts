import { runSingle } from "./runner";
import type { RunEvent, RunRequest } from "./types";

declare const self: Worker;

type Job = RunRequest & { content: string; sampled: boolean };
const send = (message: RunEvent) => self.postMessage(message);

self.onmessage = ({ data }: MessageEvent<Job>) => {
  const { content, dataFile, coolingSchedule, mutationMode, params, sampled } = data;
  try {
    const result = runSingle(content, dataFile, coolingSchedule, mutationMode, params, (entry) => {
      if (entry.iteration % 10_000 === 0) send({ event: "progress", data: entry });
    });
    // The chart only needs a bounded series. Other API consumers keep the full log.
    if (sampled && result.log.length > 2000) {
      const step = Math.ceil((result.log.length - 1) / 1999);
      result.log = result.log.filter((_, i, log) => i % step === 0 || i === log.length - 1);
    }
    send({ event: "result", data: result });
  } catch (error) {
    send({ event: "error", data: { error: error instanceof Error ? error.message : "Solver failed" } });
  }
};
