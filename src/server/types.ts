export const MutationMode = {
  SWAP:          0,
  REVERSE:       1,
  CHAIN_SWAP:    2,
  CHAIN_REVERSE: 3,
} as const;

export type MutationMode = (typeof MutationMode)[keyof typeof MutationMode];

export const CoolingSchedule = {
  LINEAR:               "linear",
  EXPONENTIAL:          "exponential",
  ADAPTIVE_STEP:        "adaptive-step",
  ADAPTIVE_PROBABILITY: "adaptive-probability",
} as const;

export type CoolingSchedule = (typeof CoolingSchedule)[keyof typeof CoolingSchedule];

// Sentinel used when a mutation index slot is not applicable
export const VOID = -1;

export const LOG_INTERVAL = 10;

// ── Configurable algorithm parameters ─────────────────────────────────────────

export interface AlgorithmParams {
  // Termination
  maxTemperature: number;   // starting temperature for all schedules
  maxIterations:  number;   // hard iteration cap
  maxStagnant:    number;   // early-exit after N non-improving steps

  // Exponential schedule (also used by Adaptive Probability's exponential branch)
  exponentialRate: number;  // T *= rate each step (e.g. 0.99)

  // Adaptive Step schedule
  adaptiveStepCoef: number; // coefficient in T = MAX - MAX * coef * ln(1 + goodMutations)

  // Adaptive Probability schedule
  adaptiveProbInitial: number; // starting probability of linear vs exponential
  adaptiveProbDelta:   number; // how much probability shifts per step toward better schedule
  adaptiveProbMin:     number; // lower clamp on probability
  adaptiveProbMax:     number; // upper clamp on probability
}

export const DEFAULT_PARAMS: AlgorithmParams = {
  maxTemperature:   100_000,
  maxIterations:    10_000_000,
  maxStagnant:      50_000,
  exponentialRate:  0.99,
  adaptiveStepCoef: 0.29,
  adaptiveProbInitial: 0.5,
  adaptiveProbDelta:   0.01,
  adaptiveProbMin:     0.1,
  adaptiveProbMax:     0.9,
};

export interface LogEntry {
  iteration:   number;
  time:        number;
  temperature: number;
  fitness:     number;
}

export interface RunRequest {
  dataFile: string;
  coolingSchedule: CoolingSchedule;
  mutationMode: MutationMode;
  params: AlgorithmParams;
}

export type RunEvent =
  | { event: "progress"; data: LogEntry }
  | { event: "result"; data: RunResult }
  | { event: "error"; data: { error: string } };

export interface RunResult {
  algorithm:    string;
  mutationMode: string;
  dataFile:     string;
  finalFitness: number;
  iterations:   number;
  tour:         number[];
  log:          LogEntry[];
  locations:    number[][];
}

// ── Label lookup tables (avoids switch statements at call sites) ───────────────

const MUTATION_MODE_LABELS: Record<MutationMode, string> = {
  [MutationMode.SWAP]:          "Swap",
  [MutationMode.REVERSE]:       "Reverse",
  [MutationMode.CHAIN_SWAP]:    "Chain Swap",
  [MutationMode.CHAIN_REVERSE]: "Chain Reverse",
};

const COOLING_SCHEDULE_LABELS: Record<CoolingSchedule, string> = {
  [CoolingSchedule.LINEAR]:               "Linear",
  [CoolingSchedule.EXPONENTIAL]:          "Exponential",
  [CoolingSchedule.ADAPTIVE_STEP]:        "Adaptive Step",
  [CoolingSchedule.ADAPTIVE_PROBABILITY]: "Adaptive Probability",
};

export const mutationModeLabel    = (mode: MutationMode):    string => MUTATION_MODE_LABELS[mode];
export const coolingScheduleLabel = (cs:   CoolingSchedule): string => COOLING_SCHEDULE_LABELS[cs];
