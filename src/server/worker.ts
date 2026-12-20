import { runSingle } from "./runner";
import { PROGRESS_INTERVAL, type RunEvent, type RunRequest } from "./types";

declare const self: Worker;

type Job = RunRequest & { content: string; sampled: boolean };
const send = (message: RunEvent) => self.postMessage(message);

self.onmessage = ({ data }: MessageEvent<Job>) => {
  const { content, dataFile, coolingSchedule, mutationMode, params, sampled } = data;
  try {
    const result = runSingle(content, dataFile, coolingSchedule, mutationMode, params, (entry) => {
      if (entry.iteration % PROGRESS_INTERVAL === 0) send({ event: "progress", data: entry });
    }, sampled);
    send({ event: "result", data: result });
  } catch (error) {
    send({ event: "error", data: { error: error instanceof Error ? error.message : "Solver failed" } });
  }
};
