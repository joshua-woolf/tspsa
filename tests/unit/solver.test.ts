import { expect, test } from "bun:test";
import { readResult } from "../../src/client/lib/solver";
import { runSingle } from "../../src/server/runner";
import { CoolingSchedule, DEFAULT_PARAMS, MutationMode } from "../../src/server/types";

const data = await Bun.file(new URL("../../data/berlin52.tsp", import.meta.url)).text();

for (const schedule of Object.values(CoolingSchedule)) {
  for (const mode of Object.values(MutationMode)) {
    test(`${schedule} / mutation ${mode} preserves the tour and reports the final step`, () => {
      const { tour, locations, finalFitness, log } = runSingle(data, "berlin52.tsp", schedule, mode,
        { ...DEFAULT_PARAMS, maxIterations: 101 });
      expect([...tour].sort((a, b) => a - b)).toEqual(Array.from({ length: 52 }, (_, i) => i));
      const length = tour.reduce((sum, city, i) => {
        const [x, y] = locations[city];
        const [u, v] = locations[tour[(i + 1) % tour.length]];
        return sum + Math.hypot(x - u, y - v);
      }, 0);
      expect(finalFitness).toBeCloseTo(length, 6);
      expect(log.at(-1)).toMatchObject({ iteration: 101, fitness: finalFitness });
    });
  }
}

test("reads progress and results across byte boundaries", async () => {
  const bytes = new TextEncoder().encode('event: progress\ndata: {"iteration":10}\n\nevent: result\ndata: {"dataFile":"café.tsp"}\n\n');
  const response = new Response(new ReadableStream({
    start(controller) {
      for (const byte of bytes) controller.enqueue(Uint8Array.of(byte));
      controller.close();
    },
  }));
  const updates: number[] = [];
  const result = await readResult(response, entry => updates.push(entry.iteration));
  expect(updates).toEqual([10]);
  expect(result.dataFile).toBe("café.tsp");
});

test("surfaces stream failures, HTTP errors and incomplete runs", async () => {
  const read = (value: string, status = 200) => readResult(new Response(value, { status }), () => {});
  await expect(read('event: error\ndata: {"error":"Failed"}\n\n')).rejects.toThrow("Failed");
  await expect(read('{"error":"File not found"}', 404)).rejects.toThrow("File not found");
  await expect(read("")).rejects.toThrow("Connection closed");
});

function withSeed<T>(run: () => T): T {
  const original = Math.random;
  let seed = 42;
  Math.random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  try {
    return run();
  } finally {
    Math.random = original;
  }
}

test("near ties preserve the original full-rescore decisions and stagnation stop", async () => {
  const input = await Bun.file(new URL("../../data/burma14.tsp", import.meta.url)).text();
  const result = withSeed(() => runSingle(input, "burma14.tsp", CoolingSchedule.ADAPTIVE_PROBABILITY,
    MutationMode.CHAIN_REVERSE, { ...DEFAULT_PARAMS, maxIterations: 10_000, maxStagnant: 1000 }));
  // Reference run from ee9b367, before incremental scoring.
  expect(result.iterations).toBe(1981);
  expect(result.tour).toEqual([2, 1, 7, 0, 9, 8, 10, 12, 6, 5, 4, 3, 11, 13]);
  expect(result.finalFitness).toBeCloseTo(32.75547089108993, 10);
  expect(result.log.at(-1)?.iteration).toBe(1981);
});

test("bounded chart sampling preserves endpoints, progress and the full solver outcome", () => {
  const params = { ...DEFAULT_PARAMS, maxIterations: 170_003, maxStagnant: 200_000 };
  const progress: number[] = [];
  const run = (sampled: boolean) => withSeed(() => runSingle(data, "berlin52.tsp", CoolingSchedule.LINEAR,
    MutationMode.CHAIN_SWAP, params, entry => {
      if (sampled && entry.iteration % 10_000 === 0) progress.push(entry.iteration);
    }, sampled));
  const full = run(false);
  const sampled = run(true);
  expect(full.log.length).toBe(17_002);
  expect(sampled.log.length).toBeLessThanOrEqual(2000);
  expect(sampled.log[0].iteration).toBe(0);
  expect(sampled.log.at(-1)?.iteration).toBe(params.maxIterations);
  expect(sampled.tour).toEqual(full.tour);
  expect(sampled.finalFitness).toBe(full.finalFitness);
  expect(progress).toEqual(Array.from({ length: 17 }, (_, i) => (i + 1) * 10_000));
  const entries = new Map(full.log.map(entry => [entry.iteration, entry]));
  for (const entry of sampled.log) {
    const reference = entries.get(entry.iteration)!;
    expect(entry.fitness).toBe(reference.fitness);
    expect(entry.temperature).toBe(reference.temperature);
  }
});
