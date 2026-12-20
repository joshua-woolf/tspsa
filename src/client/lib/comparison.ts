import type { LogEntry, RunResult } from "../../server/types";

export type Series = RunResult & { color: string; label: string };
export type Metric = "fitness" | "temperature";

// Assign colors in batch order before filtering. Each pair has light and dark theme variants.
const palette = [
  ["#2961eb", "#709cff"], ["#da5221", "#ff8d56"], ["#008574", "#33d6b0"], ["#8b42da", "#b489ff"],
  ["#d72a74", "#ff70b4"], ["#997000", "#f5cd45"], ["#0083af", "#26c4ef"], ["#56851c", "#a3cf54"],
  ["#b42e31", "#ff666c"], ["#4c46ab", "#9a9aff"], ["#93502b", "#d89770"], ["#087243", "#50b276"],
  ["#a62faa", "#e07ee6"], ["#37667c", "#7cb2c7"], ["#d28008", "#ffb151"], ["#66586f", "#c2afcf"],
];

export function makeSeries(result: RunResult, index: number): Series {
  const [light, dark] = palette[index];
  return { ...result, label: `${result.algorithm} + ${result.mutationMode}`, color: `light-dark(${light}, ${dark})` };
}

// Logs can have different sampling intervals and a shorter final interval.
// Interpolate along the displayed line, never beyond a run's last point.
export function valueAt(log: LogEntry[], metric: Metric, iteration: number) {
  let low = 0;
  let high = log.length - 1;
  if (iteration < log[low].iteration || iteration > log[high].iteration) return undefined;
  while (high - low > 1) {
    const mid = Math.floor((low + high) / 2);
    if (log[mid].iteration <= iteration) low = mid;
    else high = mid;
  }
  const a = log[low], b = log[high];
  if (iteration === b.iteration) return b[metric];
  const fraction = (iteration - a.iteration) / (b.iteration - a.iteration);
  return a[metric] + (b[metric] - a[metric]) * fraction;
}
