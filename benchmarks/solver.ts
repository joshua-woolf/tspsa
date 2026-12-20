import { runSingle } from "../src/server/runner";
import { CoolingSchedule as Schedule, DEFAULT_PARAMS, MutationMode as Mode, mutationModeLabel } from "../src/server/types";

const cases = [
  [Schedule.LINEAR, Mode.SWAP],
  [Schedule.EXPONENTIAL, Mode.REVERSE],
  [Schedule.ADAPTIVE_STEP, Mode.CHAIN_SWAP],
  [Schedule.ADAPTIVE_PROBABILITY, Mode.CHAIN_REVERSE],
] as const;
const steps = 100_000;
const params = { ...DEFAULT_PARAMS, maxIterations: steps, maxStagnant: steps };

// This standalone process resets the random stream before each solver call.
const originalRandom = Math.random;
function measure(content: string, file: string, schedule: Schedule, mode: Mode) {
  let seed = 42;
  Math.random = () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  try {
    const start = performance.now();
    const result = runSingle(content, file, schedule, mode, params);
    const elapsed = performance.now() - start;
    if (result.iterations !== steps || !Number.isFinite(result.finalFitness)) throw Error("Invalid run");
    return { elapsed, fitness: result.finalFitness.toFixed(4), tour: Bun.hash(JSON.stringify(result.tour)).toString(16) };
  } finally {
    Math.random = originalRandom;
  }
}

const files = process.argv.slice(2);
console.log("dataset\tschedule\tmutation\tmedian_ms\tfitness\ttour_hash");
for (const file of files.length ? files : ["kroA100", "pcb442", "vm1748", "pla7397"]) {
  const content = await Bun.file(`data/${file}.tsp`).text();
  for (const [schedule, mode] of cases) {
    measure(content, file, schedule, mode);
    const trials = Array.from({ length: 3 }, () => {
      Bun.gc(true);
      return measure(content, file, schedule, mode);
    });
    const median = trials.sort((a, b) => a.elapsed - b.elapsed)[1];
    console.log([file, schedule, mutationModeLabel(mode), median.elapsed.toFixed(2), median.fitness, median.tour].join("\t"));
  }
}
