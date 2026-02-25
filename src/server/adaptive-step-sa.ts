import { SA } from "./sa";
import type { AlgorithmParams, MutationMode } from "./types";

export class AdaptiveStepSA extends SA {
  get name() {
    return "AdaptiveStepSA";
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
    const { maxTemperature, adaptiveStepCoef } = this.params;
    this.temperature = Math.max(
      0,
      maxTemperature - maxTemperature * adaptiveStepCoef * Math.log(1 + this.goodMutations),
    );
  }
}
