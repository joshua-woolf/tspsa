import { SA } from "./sa";

export class LinearSA extends SA {
  get name() {
    return "LinearSA";
  }

  protected updateTemperature(): void {
    this.temperature = Math.max(0, this.temperature - 1);
  }
}
