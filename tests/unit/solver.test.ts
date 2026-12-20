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
