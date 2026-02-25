import { SA } from "./sa";
import type { AlgorithmParams, MutationMode } from "./types";

const LINEAR      = 0;
const EXPONENTIAL = 1;

export class AdaptiveProbabilitySA extends SA {
  // Probability of applying linear (vs exponential) cooling on each step.
  // Adjusted toward whichever schedule is producing better mutations.
  private probability:      number;
  private lastScheduleUsed = LINEAR;

  get name() {
    return "AdaptiveProbabilitySA";
  }

  constructor(
    locations:    number[][],
    distances:    Float64Array,
    mutationMode: MutationMode,
    params:       AlgorithmParams,
  ) {
    super(locations, distances, mutationMode, params);
    this.probability = params.adaptiveProbInitial;
  }

  protected updateTemperature(): void {
    this.probability = this.adjustedProbability();

    if (Math.random() < this.probability) {
      this.temperature = Math.max(0, this.temperature - 1);
      this.lastScheduleUsed = LINEAR;
    } else {
      this.temperature = Math.max(0, this.temperature * this.params.exponentialRate);
      this.lastScheduleUsed = EXPONENTIAL;
    }
  }

  /**
   * Returns probability adjusted by ±delta, clamped to [min, max].
   *
   * The rule: lean toward whichever schedule just produced a good mutation,
   * and lean away from whichever produced a bad one.
   *
   *   lastScheduleUsed=LINEAR,      lastMutation= 1 → increase p (more linear)
   *   lastScheduleUsed=LINEAR,      lastMutation=-1 → decrease p (less linear)
   *   lastScheduleUsed=EXPONENTIAL, lastMutation= 1 → decrease p (more exponential)
   *   lastScheduleUsed=EXPONENTIAL, lastMutation=-1 → increase p (less exponential)
   */
  private adjustedProbability(): number {
    const { adaptiveProbDelta, adaptiveProbMin, adaptiveProbMax } = this.params;
    const scheduleSign = this.lastScheduleUsed === LINEAR ? 1 : -1;
    const delta = scheduleSign * this.lastMutation * adaptiveProbDelta;
    return Math.max(adaptiveProbMin, Math.min(adaptiveProbMax, this.probability + delta));
  }
}
