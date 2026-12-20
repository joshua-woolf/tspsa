import { ChevronRight, RotateCcw, Settings2 } from "lucide-react";
import { useState } from "react";
import { DEFAULT_PARAMS, type AlgorithmParams } from "../../server/types";
import { Button } from "./ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "./ui/dialog";
import { Input } from "./ui/input";

type Field = [keyof AlgorithmParams, string, string, number, number?];

const groups: { title: string; fields: Field[] }[] = [
  { title: "General", fields: [
    ["maxTemperature", "Initial temperature", "Sets the starting temperature for every schedule.", 1],
    ["maxIterations", "Max iterations", "Stop after this many steps.", 1000],
    ["maxStagnant", "Stagnation limit", "Stop after this many consecutive rejected changes.", 100],
  ] },
  { title: "Exponential", fields: [
    ["exponentialRate", "Cooling rate", "Multiply temperature by this value each step. Values closer to 1 cool more slowly.", 0.8, 0.9999],
  ] },
  { title: "Adaptive Step", fields: [
    ["adaptiveStepCoef", "Coefficient", "Higher values cool faster as accepted changes accumulate.", 0.01, 2],
  ] },
  { title: "Adaptive Probability", fields: [
    ["adaptiveProbInitial", "Initial P(linear)", "Starting chance of choosing linear cooling.", 0.1, 0.9],
    ["adaptiveProbDelta", "Adjustment delta", "Change in probability after each step.", 0.001, 0.1],
    ["adaptiveProbMin", "Min probability", "Lower bound on the chance of linear cooling.", 0.01, 0.49],
    ["adaptiveProbMax", "Max probability", "Upper bound on the chance of linear cooling.", 0.51, 0.99],
  ] },
];

export function Parameters({ params, onChange, disabled }: {
  params: AlgorithmParams;
  onChange: (params: AlgorithmParams) => void;
  disabled: boolean;
}) {
  const [open, setOpen] = useState(false);
  const changed = groups.some(group => group.fields.some(([key]) => params[key] !== DEFAULT_PARAMS[key]));
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="ghost" className="h-11 w-full justify-start px-0! hover:bg-transparent hover:text-primary" disabled={disabled}>
          <Settings2 /> Parameters
          {changed && <span className="text-xs text-primary">Custom</span>}
          <ChevronRight className="ml-auto text-muted-foreground" />
        </Button>
      </DialogTrigger>
      <DialogContent className="bg-card sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Parameters</DialogTitle>
          <DialogDescription>Settings apply to the next run. Each schedule uses its own cooling settings.</DialogDescription>
        </DialogHeader>
        <form onSubmit={e => {
          e.preventDefault();
          const data = new FormData(e.currentTarget);
          const next = { ...params };
          for (const { fields } of groups) {
            for (const [key] of fields) next[key] = Number(data.get(key));
          }
          onChange(next);
          setOpen(false);
        }}>
          <div className="max-h-[min(58dvh,36rem)] space-y-6 overflow-auto border-y px-1 py-4 pr-3">
            {groups.map(({ title, fields }) => (
              <fieldset key={title} className="space-y-3">
                <legend className="mb-2 text-sm font-semibold text-primary">{title}</legend>
                {fields.map(([key, label, hint, min, max]) => (
                  <div key={key} className="grid items-center gap-1 min-[400px]:grid-cols-[1fr_7rem] min-[400px]:gap-4">
                    <div>
                      <label htmlFor={key} className="text-sm font-medium">{label}</label>
                      <p id={key + "-hint"} className="text-xs text-muted-foreground">{hint}</p>
                    </div>
                    <Input type="number" id={key} name={key} aria-describedby={key + "-hint"}
                      min={min} max={max} step={key === "maxIterations" || key === "maxStagnant" ? 1 : "any"}
                      required defaultValue={params[key]} />
                  </div>
                ))}
              </fieldset>
            ))}
          </div>
          <DialogFooter className="mt-4">
            <Button type="button" variant="ghost" className="sm:mr-auto" onClick={e => {
              const form = e.currentTarget.form!;
              for (const [key, value] of Object.entries(DEFAULT_PARAMS)) {
                (form.elements.namedItem(key) as HTMLInputElement).value = String(value);
              }
            }}><RotateCcw />Reset to defaults</Button>
            <Button type="submit">Apply settings</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
