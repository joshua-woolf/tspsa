import { memo } from "react";
import { Clock3, MapPin, Repeat2, Waypoints } from "lucide-react";
import { count, distance } from "@/lib/solver";
import type { RunResult } from "../../server/types";
import { Convergence, Tour } from "./Plots";

function Metrics({ result }: { result: RunResult }) {
  const time = result.log.at(-1)!.time;
  const stats = [
    { label: "Tour distance", value: distance(result.finalFitness), icon: Waypoints, color: "text-primary bg-primary/10" },
    { label: "Cities", value: count(result.tour.length), icon: MapPin, color: "text-violet-600 bg-violet-500/10 dark:text-violet-400" },
    { label: "Iterations", value: count(result.iterations), icon: Repeat2, color: "text-teal-600 bg-teal-500/10 dark:text-teal-400" },
    { label: "Run time", value: time < 1000 ? time + " ms" : (time / 1000).toFixed(2) + " s", icon: Clock3, color: "text-amber-600 bg-amber-500/10 dark:text-amber-400" },
  ];
  return (
    <dl className="panel grid grid-cols-2 gap-y-4 py-4 md:grid-cols-[1.25fr_0.9fr_1.1fr_1fr]">
      {stats.map(({ label, value, icon: Icon, color }) => (
        <div key={label} className="flex items-center gap-3 px-4 even:border-l md:not-first:border-l xl:px-6">
          <div className={`hidden size-10 shrink-0 place-items-center rounded-xl sm:grid lg:hidden xl:grid ${color}`}><Icon size={20} /></div>
          <div>
            <dt className="text-[13px] font-medium text-muted-foreground">{label}</dt>
            <dd className="mt-0.5 text-xl font-semibold tracking-tight tabular-nums max-[380px]:text-base xl:text-[23px]">{value}</dd>
          </div>
        </div>
      ))}
    </dl>
  );
}

// A progress update for the next run shouldn't repaint thousands of cities.
export const Results = memo(function Results({ results, selected, select, example }: {
  results: RunResult[];
  selected: number;
  select: (index: number) => void;
  example: boolean;
}) {
  const result = results[selected];
  return (
    <>
      <Metrics result={result} />
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-[13px]">
        <span className="rounded-md border bg-card px-2 py-0.5 font-mono text-xs font-medium">{result.dataFile}</span>
        {results.length > 1 ? (
          <select aria-label="Compare results" value={selected} onChange={e => select(Number(e.target.value))}
            className="max-w-full rounded-md border bg-card p-1 font-medium">
            {results.map((r, i) => (
              <option key={i} value={i}>
                {r.algorithm} + {r.mutationMode} · {distance(r.finalFitness)} · {count(r.iterations)} iterations
              </option>
            ))}
          </select>
        ) : <span className="text-muted-foreground">{result.algorithm} + {result.mutationMode}</span>}
        <span className="ml-auto flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
          <span className="size-1.5 rounded-full bg-emerald-500" />{example ? "Example run" : "Completed"}
        </span>
      </div>
      <Tour key={selected} result={result} />
      <Convergence result={result} />
    </>
  );
});
