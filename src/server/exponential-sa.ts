import { SA } from "./sa";

export class ExponentialSA extends SA {
  get name() {
    return "ExponentialSA";
  }

  protected updateTemperature(): void {
    this.temperature = Math.max(0, this.temperature * this.params.exponentialRate);
  }
}
