import { useEffect, useState } from "react";
import { CircleHelp, Moon, Sun } from "lucide-react";
import mark from "../mark.svg";
import { Button } from "./ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "./ui/dialog";

export function Header() {
  const [dark, setDark] = useState(() => localStorage.getItem("theme") === "dark");
  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
    localStorage.setItem("theme", dark ? "dark" : "light");
  }, [dark]);
  return (
    <header className="border-b bg-card">
      <div className="workspace flex h-17 items-center gap-3">
        <img src={mark} alt="" className="size-9" />
        <h1 className="text-[22px] font-bold tracking-tight">TSPSA</h1>
        <span className="ml-1 hidden border-l pl-4 text-sm font-medium text-muted-foreground sm:block">
          Travelling Salesman Problem
        </span>
        <Dialog>
          <DialogTrigger asChild>
            <Button variant="ghost" className="ml-auto text-secondary-foreground"><CircleHelp /><span className="max-[360px]:sr-only">How it works</span></Button>
          </DialogTrigger>
          <DialogContent className="bg-card">
            <DialogHeader>
              <DialogTitle>Simulated annealing</DialogTitle>
              <DialogDescription>Find a short tour that visits each city once and returns to its starting point.</DialogDescription>
            </DialogHeader>
            <div className="max-h-[55dvh] space-y-4 overflow-auto text-sm leading-relaxed text-secondary-foreground">
              <p>Choose a dataset and select one or more cooling schedules and mutation modes. The solver starts each combination with a random tour, so repeating a run can give different results.</p>
              <p><b>Cooling</b> controls how often the solver accepts a longer route to explore alternatives. Linear cooling subtracts a fixed amount at each step. Exponential cooling multiplies by a rate. Adaptive Step adjusts to accepted changes. Adaptive Probability switches between linear and exponential cooling.</p>
              <p><b>Mutation</b> changes the route. Swap exchanges two cities and Reverse exchanges neighbours. Chain Swap trades two segments and Chain Reverse reverses a segment.</p>
              <p><b>Fitness</b> is the total Euclidean distance in dataset coordinates, including the return trip. Lower is better. When comparing runs, toggle a row to hide or show its route and curves. Choose <b>Only</b> to isolate one run or <b>Show all</b> to restore the comparison. Hover over the chart to compare values at the same iteration.</p>
              <p className="text-xs text-muted-foreground">Joshua Woolf · UKZN Computer Science Honours Project, 2011</p>
            </div>
          </DialogContent>
        </Dialog>
        <span className="h-5 border-l" />
        <Button variant="ghost" size="icon" className="text-secondary-foreground" aria-label={dark ? "Use light theme" : "Use dark theme"}
          onClick={() => setDark(!dark)}>{dark ? <Sun className="size-[18px]" /> : <Moon className="size-[18px]" />}</Button>
      </div>
    </header>
  );
}
