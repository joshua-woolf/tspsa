import { SA } from "./sa";

export class AdaptiveStepSA extends SA {
  get name() {
    return "AdaptiveStepSA";
  }

  protected updateTemperature(): void {
    const { maxTemperature, adaptiveStepCoef } = this.params;
    this.temperature = Math.max(
      0,
      maxTemperature - maxTemperature * adaptiveStepCoef * Math.log(1 + this.goodMutations),
    );
  }
}
