import { LinearSA }              from "./linear-sa";
import { ExponentialSA }         from "./exponential-sa";
import { AdaptiveStepSA }        from "./adaptive-step-sa";
import { AdaptiveProbabilitySA } from "./adaptive-probability-sa";
import { parseTSPFile }          from "./data-importer";
import {
  CoolingSchedule,
  type AlgorithmParams,
  type MutationMode,
  type RunResult,
  type LogEntry,
  mutationModeLabel,
  coolingScheduleLabel,
} from "./types";
import type { SA } from "./sa";

// ── SA factory map (eliminates switch statement) ───────────────────────────────

type SAConstructor = new (
  locations:    number[][],
  distances:    Float64Array,
  mutationMode: MutationMode,
  params:       AlgorithmParams,
) => SA;

const SA_BY_SCHEDULE: Record<CoolingSchedule, SAConstructor> = {
  [CoolingSchedule.LINEAR]:               LinearSA,
  [CoolingSchedule.EXPONENTIAL]:          ExponentialSA,
  [CoolingSchedule.ADAPTIVE_STEP]:        AdaptiveStepSA,
  [CoolingSchedule.ADAPTIVE_PROBABILITY]: AdaptiveProbabilitySA,
};

// ── Public API ─────────────────────────────────────────────────────────────────

export function runSingle(
  fileContent:  string,
  dataFile:     string,
  schedule:     CoolingSchedule,
  mutationMode: MutationMode,
  params:       AlgorithmParams,
  onProgress?:  (entry: LogEntry) => void,
): RunResult {
  const data    = parseTSPFile(fileContent);
  const SAClass = SA_BY_SCHEDULE[schedule];
  const result  = new SAClass(data.locations, data.distances, mutationMode, params).run(onProgress);

  return {
    algorithm:    coolingScheduleLabel(schedule),
    mutationMode: mutationModeLabel(mutationMode),
    dataFile,
    finalFitness: result.finalFitness,
    iterations:   result.iterations,
    tour:         result.tour,
    log:          result.log,
    locations:    data.locations,
  };
}
