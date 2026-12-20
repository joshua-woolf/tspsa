import { memo, useMemo, useState } from "react";
import { makeSeries } from "@/lib/comparison";
import { Checkbox } from "./ui/checkbox";
import { Button } from "./ui/button";
import { Clock3, MapPin, Repeat2, Waypoints } from "lucide-react";
import { count, distance } from "@/lib/solver";
import type { RunResult } from "../../server/types";
import { Convergence, Tour } from "./Plots";

function duration(result: RunResult) {
  const time = result.log.at(-1)!.time;
  return time < 1000 ? time + " ms" : (time / 1000).toFixed(2) + " s";
}

function Metrics({ result }: { result: RunResult }) {
  const stats = [
    { label: "Tour distance", value: distance(result.finalFitness), icon: Waypoints, color: "text-primary bg-primary/10" },
    { label: "Cities", value: count(result.tour.length), icon: MapPin, color: "text-violet-600 bg-violet-500/10 dark:text-violet-400" },
    { label: "Iterations", value: count(result.iterations), icon: Repeat2, color: "text-teal-600 bg-teal-500/10 dark:text-teal-400" },
    { label: "Run time", value: duration(result), icon: Clock3, color: "text-amber-600 bg-amber-500/10 dark:text-amber-400" },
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
export const Results = memo(function Results({ results, example }: {
  results: RunResult[];
  example: boolean;
}) {
  const [hidden, setHidden] = useState<string[]>([]);
  const series = useMemo(() => results.map(makeSeries), [results]);
  const visible = useMemo(() => series.filter(run => !hidden.includes(run.label)), [series, hidden]);
  const [first] = series;
  const comparison = series.length > 1;
  const filters = comparison && (
    <section className="panel min-w-0 overflow-hidden" aria-label="Filter configurations">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2 sm:px-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:gap-3">
          <span className="font-mono text-sm font-semibold">{first.dataFile}</span>
          <span className="text-xs text-muted-foreground">{count(first.tour.length)} cities</span>
        </div>
        <span className="ml-auto text-xs text-muted-foreground" aria-live="polite">{visible.length} of {series.length} visible</span>
        <Button variant="ghost" size="sm" className="px-1 text-primary" disabled={!hidden.length} onClick={() => setHidden([])}>
          Show all
        </Button>
      </div>
      <div className="max-h-64 overflow-auto border-t">
        <table className="w-full text-right text-[13px] tabular-nums">
          <thead className="sticky top-0 z-10 bg-muted text-xs text-muted-foreground">
            <tr className="[&>th]:px-2 [&>th]:py-2 [&>th]:font-medium">
              <th className="pl-4! text-left sm:pl-5!">Configuration</th>
              <th>Distance</th>
              <th className="max-sm:hidden">Iterations</th>
              <th className="max-sm:hidden">Run time</th>
              <th><span className="sr-only">Isolate</span></th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {series.map(run => {
              const shown = !hidden.includes(run.label);
              return (
                <tr key={run.label} className="hover:bg-muted/50 [&>td]:px-2">
                  <th scope="row" className="pl-4 text-left font-medium sm:pl-5">
                    <label className="flex cursor-pointer items-center gap-2.5 py-2.5">
                      <Checkbox checked={shown} aria-label={run.label}
                        style={{ borderColor: run.color, backgroundColor: shown ? run.color : undefined }}
                        className="text-white! dark:text-slate-950!"
                        onCheckedChange={checked => setHidden(checked
                          ? hidden.filter(label => label !== run.label)
                          : [...hidden, run.label])} />
                      <span>
                        <span className={shown ? "" : "text-muted-foreground line-through"}>{run.label}</span>
                        <span className="block text-[11px] font-normal text-muted-foreground sm:hidden">
                          {count(run.iterations)} iterations · {duration(run)}
                        </span>
                      </span>
                    </label>
                  </th>
                  <td className="font-medium">{distance(run.finalFitness)}</td>
                  <td className="text-muted-foreground max-sm:hidden">{count(run.iterations)}</td>
                  <td className="text-muted-foreground max-sm:hidden">{duration(run)}</td>
                  <td className="w-16">
                    <Button variant="ghost" size="xs" className="text-primary" aria-label={`Only ${run.label}`}
                      onClick={() => setHidden(series.filter(item => item !== run).map(item => item.label))}>
                      Only
                    </Button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );

  return (
    <>
      {filters || (
        <>
          <Metrics result={first} />
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-[13px]">
            <span className="rounded-md border bg-card px-2 py-0.5 font-mono text-xs font-medium">{first.dataFile}</span>
            <span className="text-muted-foreground">{first.label}</span>
            <span className="ml-auto flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
              <span className="size-1.5 rounded-full bg-emerald-500" />{example ? "Example run" : "Completed"}
            </span>
          </div>
        </>
      )}
      <Tour runs={visible} file={first.dataFile} filters={filters} />
      <Convergence runs={visible} />
    </>
  );
});
