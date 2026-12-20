import { Tour } from "./mutator";
import {
  LOG_INTERVAL,
  PROGRESS_INTERVAL,
  MutationMode,
  type AlgorithmParams,
  type LogEntry,
} from "./types";

// ── Helpers ────────────────────────────────────────────────────────────────────

function randomTour(nodeCount: number): Int32Array {
  const tour = new Int32Array(nodeCount);
  for (let i = 0; i < nodeCount; i++) tour[i] = i;
  // Fisher-Yates shuffle for a uniform random permutation
  for (let i = nodeCount - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [tour[i], tour[j]] = [tour[j], tour[i]];
  }
  return tour;
}

export abstract class SA {
  protected goodMutations = 0;
  protected lastMutation = 0;
  protected temperature: number;
  private readonly tour: Tour;

  constructor(
    locations: number[][],
    private readonly mutationMode: MutationMode,
    protected readonly params: AlgorithmParams,
  ) {
    this.temperature = params.maxTemperature;
    this.tour = new Tour(locations, randomTour(locations.length));
  }

  abstract get name(): string;
  protected abstract updateTemperature(): void;

  run(onProgress?: (entry: LogEntry) => void, sampled = false) {
    const { maxTemperature, maxIterations, maxStagnant } = this.params;
    const { tour, mutationMode } = this;
    const n = tour.order.length;
    const half = Math.floor(n / 2);
    const maxBlock = Math.floor(Math.sqrt(n));
    const tieTolerance = 2 * n * Number.EPSILON;
    const reverse = mutationMode === MutationMode.REVERSE || mutationMode === MutationMode.CHAIN_REVERSE;
    let fitness = tour.distance();
    let stagnant = 0;
    const log: LogEntry[] = [{ iteration: 0, time: 0, temperature: maxTemperature, fitness }];
    let stride = LOG_INTERVAL;
    let nextLog = stride;
    let nextProgress = PROGRESS_INTERVAL;
    const startTime = performance.now();

    for (let iteration = 1; ; iteration++) {
      let a: number, b: number;
      let size = 1;
      switch (mutationMode) {
        case MutationMode.REVERSE:
          a = Math.floor(Math.random() * (n - 1));
          b = a + 1;
          break;
        case MutationMode.CHAIN_SWAP: {
          size = Math.max(1, Math.min(maxBlock, Math.floor(maxBlock * this.temperature / maxTemperature)));
          a = Math.floor(Math.random() * (half - size));
          b = Math.floor(Math.random() * (half - size)) + half;
          break;
        }
        case MutationMode.SWAP:
        case MutationMode.CHAIN_REVERSE: {
          const i = Math.floor(Math.random() * n), j = Math.floor(Math.random() * n);
          a = Math.min(i, j);
          b = Math.max(i, j);
          break;
        }
      }

      let delta = reverse ? tour.reverseDelta(a, b) : tour.swapDelta(a, b, size);
      // Near a tie, summing the same edges in a different order can change
      // the strict improvement test and hence the random draws that follow.
      // Only these proposals need both full sums in the original tour order.
      const checkTie = a !== b && Math.abs(delta) <= tieTolerance * fitness;
      if (checkTie) {
        fitness = tour.distance();
        if (reverse) tour.reverse(a, b);
        else tour.swap(a, b, size);
        delta = tour.distance() - fitness;
      }
      const accepted = delta < 0 || Math.random() * maxTemperature <= this.temperature;
      // A tie check has already applied the move. Both operations undo themselves.
      if (accepted !== checkTie) {
        if (reverse) tour.reverse(a, b);
        else tour.swap(a, b, size);
      }
      if (accepted) {
        fitness += delta;
        this.goodMutations++;
        this.lastMutation = 1;
        stagnant = 0;
      } else {
        if (this.goodMutations > 0) this.goodMutations--;
        this.lastMutation = -1;
        stagnant++;
      }

      this.updateTemperature();
      const finished = iteration >= maxIterations || stagnant >= maxStagnant;
      if (iteration === nextLog || iteration === nextProgress || finished) {
        // Report the exact closed-tour sum at termination, independent of
        // rounding accumulated by incremental updates.
        if (finished) fitness = tour.distance();
        const entry = {
          iteration, time: Math.round(performance.now() - startTime),
          temperature: this.temperature, fitness,
        };
        if (iteration === nextLog || finished) {
          // A run can stop early, so its final length isn't known in advance.
          // Double the stride when the chart fills, retaining iteration zero.
          if (sampled && log.length === 2000) {
            for (let i = 0; i < log.length / 2; i++) log[i] = log[2 * i];
            log.length /= 2;
            stride *= 2;
          }
          log.push(entry);
          nextLog = iteration + stride;
        }
        if (iteration === nextProgress) nextProgress += PROGRESS_INTERVAL;
        onProgress?.(entry);
      }
      if (finished) return { log, tour: Array.from(tour.order), finalFitness: fitness, iterations: iteration };
    }
  }
}
