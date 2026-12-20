import { mutate } from "./mutator";
import {
  VOID,
  LOG_INTERVAL,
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

type MutationIndices = { idx1: number; idx2: number; idx3: number; idx4: number };

/**
 * Returns the four mutation indices for one SA step.
 * Indices that are not meaningful for a given mode are set to VOID.
 */
function mutationIndicesFor(
  mode:           MutationMode,
  tourLen:        number,
  temperature:    number,
  maxTemperature: number,
): MutationIndices {
  const randInt = (max: number) => Math.floor(Math.random() * max);

  switch (mode) {
    case MutationMode.SWAP:
      return { idx1: randInt(tourLen), idx2: randInt(tourLen), idx3: VOID, idx4: VOID };

    case MutationMode.REVERSE: {
      const idx1 = randInt(tourLen - 1);
      return { idx1, idx2: idx1 + 1, idx3: VOID, idx4: VOID };
    }

    case MutationMode.CHAIN_SWAP: {
      const maxSegmentLen = Math.floor(Math.sqrt(tourLen));
      const segmentLen    = Math.max(1, Math.min(
        maxSegmentLen,
        Math.floor(maxSegmentLen * temperature / maxTemperature),
      ));
      const halfLen = Math.floor(tourLen / 2);
      const idx1    = randInt(halfLen - segmentLen);
      const idx3    = randInt(halfLen - segmentLen) + halfLen;
      return { idx1, idx2: idx1 + segmentLen, idx3, idx4: idx3 + segmentLen };
    }

    case MutationMode.CHAIN_REVERSE:
      return { idx1: randInt(tourLen), idx2: randInt(tourLen), idx3: VOID, idx4: VOID };
  }
}

// ── Abstract base class ────────────────────────────────────────────────────────

// Mutator operation codes passed to `mutate()`
const SWAP_OP    = 0;
const REVERSE_OP = 1;

export abstract class SA {
  protected readonly length: number;
  protected readonly tour:   Int32Array;
  protected readonly params: AlgorithmParams;

  // Exposed to subclasses so their cooling-schedule formulas can read them
  protected iteration     = 0;
  protected stagnant      = 0;
  protected goodMutations = 0;
  protected lastMutation  = 0; // +1 after an accepted mutation, -1 after a rejected one
  protected oldFitness    = 0;
  protected temperature:  number;

  private readonly distances:    Float64Array;
  private readonly mutationMode: MutationMode;

  constructor(
    locations:    number[][],
    distances:    Float64Array,
    mutationMode: MutationMode,
    params:       AlgorithmParams,
  ) {
    this.length       = locations.length;
    this.distances    = distances;
    this.mutationMode = mutationMode;
    this.params       = params;
    this.temperature  = params.maxTemperature;
    this.tour         = randomTour(this.length);
  }

  abstract get name(): string;
  protected abstract updateTemperature(): void;

  run(onProgress?: (entry: LogEntry) => void): {
    log:          LogEntry[];
    tour:         number[];
    finalFitness: number;
    iterations:   number;
  } {
    const { maxTemperature, maxIterations, maxStagnant } = this.params;
    const log: LogEntry[] = [];
    this.oldFitness = this.tourDistance();
    log.push({ iteration: 0, time: 0, temperature: maxTemperature, fitness: this.oldFitness });

    const startTime = performance.now();
    // Even-numbered modes (SWAP=0, CHAIN_SWAP=2) use the swap mutator;
    // odd-numbered modes (REVERSE=1, CHAIN_REVERSE=3) use the reverse mutator.
    const mutatorOp = this.mutationMode % 2 === 0 ? SWAP_OP : REVERSE_OP;

    while (true) {
      const { idx1, idx2, idx3, idx4 } = mutationIndicesFor(
        this.mutationMode,
        this.length,
        this.temperature,
        maxTemperature,
      );

      mutate(mutatorOp, this.tour, idx1, idx2, idx3, idx4);
      const newFitness = this.tourDistance();

      const accepted = newFitness < this.oldFitness
        || Math.random() * maxTemperature <= this.temperature;

      if (accepted) {
        this.oldFitness    = newFitness;
        this.goodMutations++;
        this.lastMutation  = 1;
        this.stagnant      = 0;
      } else {
        mutate(mutatorOp, this.tour, idx1, idx2, idx3, idx4); // undo
        if (this.goodMutations > 0) this.goodMutations--;
        this.lastMutation = -1;
        this.stagnant++;
      }

      this.updateTemperature();
      this.iteration++;

      const finished = this.iteration >= maxIterations || this.stagnant >= maxStagnant;
      if (this.iteration % LOG_INTERVAL === 0 || finished) {
        const entry: LogEntry = {
          iteration:   this.iteration,
          time:        Math.round(performance.now() - startTime),
          temperature: this.temperature,
          fitness:     this.oldFitness,
        };
        log.push(entry);
        onProgress?.(entry);
      }

      if (finished) break;
    }

    return { log, tour: Array.from(this.tour), finalFitness: this.oldFitness, iterations: this.iteration };
  }

  private tourDistance(): number {
    const { tour, distances, length: n } = this;
    let total = distances[tour[n - 1] * n + tour[0]]; // closing edge back to start
    for (let i = 0; i < n - 1; i++) {
      total += distances[tour[i] * n + tour[i + 1]];
    }
    return total;
  }
}
