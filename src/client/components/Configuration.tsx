import { useState } from "react";
import { ChevronDown, Database, Play, RotateCcw, SlidersHorizontal, Square } from "lucide-react";
import { cn } from "@/lib/utils";
import { CoolingSchedule, MutationMode, coolingScheduleLabel, mutationModeLabel, type AlgorithmParams } from "../../server/types";
import { Parameters } from "./Parameters";
import { Button } from "./ui/button";
import { Checkbox } from "./ui/checkbox";

export interface Settings {
  dataFile: string;
  schedules: CoolingSchedule[];
  mutations: MutationMode[];
  params: AlgorithmParams;
}

function Options<T extends string | number>({ title, choices, selected, label, onChange, disabled }: {
  title: string;
  choices: T[];
  selected: T[];
  label: (choice: T) => string;
  onChange: (selected: T[]) => void;
  disabled: boolean;
}) {
  return (
    <fieldset className="border-b pb-4">
      <legend className="mb-2 text-sm font-semibold">{title}</legend>
      {choices.map(choice => (
        <label key={choice} className="flex min-h-8 cursor-pointer items-center gap-3 text-sm text-secondary-foreground hover:text-primary">
          <Checkbox checked={selected.includes(choice)} disabled={disabled}
            onCheckedChange={checked => onChange(choices.filter(c => c === choice ? checked : selected.includes(c)))} />
          {label(choice)}
        </label>
      ))}
    </fieldset>
  );
}

export function Configuration({ files, settings, change, reset, run, stop, running }: {
  files: string[];
  settings: Settings;
  change: (settings: Settings) => void;
  reset: () => void;
  run: () => void;
  stop: () => void;
  running: boolean;
}) {
  const { dataFile, schedules, mutations, params } = settings;
  const combinations = schedules.length * mutations.length;
  const [expanded, setExpanded] = useState(false);
  return (
    <section className="panel self-start">
      <div className="flex h-14 items-center justify-between px-5">
        <h2 className="panel-title max-lg:hidden"><SlidersHorizontal />Configuration</h2>
        <button className="panel-title h-full grow lg:hidden" aria-expanded={expanded} aria-controls="settings"
          onClick={() => setExpanded(!expanded)}>
          <SlidersHorizontal />Configuration<ChevronDown className={expanded ? "rotate-180" : ""} />
        </button>
        <Button size="icon-sm" variant="ghost" className={cn("-mr-2 text-muted-foreground", !expanded && "max-lg:hidden")} onClick={reset}
          disabled={running} aria-label="Reset configuration" title="Reset configuration"><RotateCcw /></Button>
      </div>
      <div id="settings" className={cn("border-t px-5 pt-5", !expanded && "max-lg:hidden")}>
        <div className="space-y-5">
          <div className="border-b pb-5">
            <label htmlFor="dataset" className="mb-2 block text-sm font-semibold">Dataset</label>
            <div className="relative">
              <Database className="pointer-events-none absolute top-3 left-3 size-4 text-muted-foreground" />
              <select id="dataset" value={dataFile} disabled={running || !files.length}
                className="h-10 w-full cursor-pointer appearance-none rounded-lg border border-input bg-card pr-8 pl-9 text-sm shadow-xs outline-none focus-visible:ring-3 focus-visible:ring-ring/40"
                onChange={e => change({ ...settings, dataFile: e.target.value })}>
                {files.map(file => <option key={file}>{file}</option>)}
              </select>
              <ChevronDown className="pointer-events-none absolute top-3 right-3 size-4 text-muted-foreground" />
            </div>
          </div>
          <Options title="Cooling schedule" choices={Object.values(CoolingSchedule)} selected={schedules}
            label={coolingScheduleLabel} disabled={running} onChange={schedules => change({ ...settings, schedules })} />
          <Options title="Mutation mode" choices={Object.values(MutationMode)} selected={mutations}
            label={mutationModeLabel} disabled={running} onChange={mutations => change({ ...settings, mutations })} />
        </div>
        <div className="py-2">
          <Parameters params={params} onChange={params => change({ ...settings, params })} disabled={running} />
        </div>
      </div>
      <div className="border-t p-3 lg:p-5">
        {running ? (
          <Button className="h-11 w-full" variant="outline" onClick={stop}><Square fill="currentColor" />Stop solver</Button>
        ) : (
          <Button className="h-11 w-full rounded-lg font-semibold shadow-sm" onClick={() => { setExpanded(false); run(); }} disabled={!files.length || !combinations}>
            <Play fill="currentColor" />{combinations > 1 ? `Run ${combinations} combinations` : "Run solver"}
          </Button>
        )}
        {!combinations && <p className="mt-2 text-xs text-muted-foreground">Choose a cooling schedule and a mutation mode.</p>}
      </div>
    </section>
  );
}
