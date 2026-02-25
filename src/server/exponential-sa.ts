import { SA } from "./sa";
import type { AlgorithmParams, MutationMode } from "./types";

export class ExponentialSA extends SA {
  get name() {
    return "ExponentialSA";
  }

  constructor(
    dataLocations: number[][],
    dataDistances: Float64Array,
    mutationMode:  MutationMode,
    params:        AlgorithmParams,
  ) {
    super(dataLocations, dataDistances, mutationMode, params);
  }

  protected updateTemperature(): void {
    this.temperature = Math.max(0, this.temperature * this.params.exponentialRate);
  }
}
