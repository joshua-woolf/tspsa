import { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { LoaderCircle } from "lucide-react";
import {
  CoolingSchedule, DEFAULT_PARAMS, MutationMode, coolingScheduleLabel, mutationModeLabel, type RunResult,
} from "../server/types";
import { Configuration, type Settings } from "./components/Configuration";
import { Header } from "./components/Header";
import { Results } from "./components/Results";
import { count, distance, listFiles, runSolver } from "./lib/solver";
import "./styles.css";

const defaults: Settings = {
  dataFile: "kroA100.tsp",
  schedules: [CoolingSchedule.EXPONENTIAL],
  mutations: [MutationMode.CHAIN_REVERSE],
  params: DEFAULT_PARAMS,
};

function App() {
  const [files, setFiles] = useState<string[]>([]);
  const [settings, setSettings] = useState(defaults);
  const [results, setResults] = useState<RunResult[]>([]);
  const [selected, setSelected] = useState(0);
  const [example, setExample] = useState(true);
  const [progress, setProgress] = useState("");
  const [errors, setErrors] = useState<string[]>([]);
  const [stopped, setStopped] = useState(false);
  const active = useRef<AbortController | null>(null);

  async function run({ dataFile, schedules, mutations, params }: Settings, isExample = false) {
    const controller = new AbortController();
    active.current = controller;
    setExample(isExample);
    setStopped(false);
    setErrors([]);
    setResults([]);
    setSelected(0);
    const jobs = schedules.flatMap(coolingSchedule => mutations.map(mutationMode =>
      ({ dataFile, coolingSchedule, mutationMode, params })));
    let completed = 0;
    for (const [i, job] of jobs.entries()) {
      const name = `${coolingScheduleLabel(job.coolingSchedule)} + ${mutationModeLabel(job.mutationMode)}`;
      const status = `Running ${i + 1}/${jobs.length} · ${name}`;
      setProgress(status);
      try {
        const result = await runSolver(job, controller.signal, entry => {
          setProgress(`${status} · ${count(entry.iteration)} iterations · ${distance(entry.fitness)} fitness`);
        });
        setResults(previous => [...previous, result]);
        setSelected(completed++);
      } catch (error) {
        if (controller.signal.aborted) {
          setStopped(true);
          break;
        }
        setErrors(previous => [...previous, `${name} — ${error instanceof Error ? error.message : "Run failed"}`]);
      }
    }
    active.current = null;
    setProgress("");
  }

  useEffect(() => {
    const controller = new AbortController();
    listFiles(controller.signal).then(data => {
      setFiles(data);
      if (data.includes(defaults.dataFile)) void run(defaults, true);
      else setSettings({ ...defaults, dataFile: data[0] });
    }).catch(error => {
      if (!controller.signal.aborted) setErrors([error.message]);
    });
    return () => {
      controller.abort();
      active.current?.abort();
    };
  }, []);

  return (
    <>
      <Header />
      <main className="workspace grid gap-5 py-5 md:py-7 lg:grid-cols-[18rem_minmax(0,1fr)] xl:grid-cols-[19.5rem_minmax(0,1fr)] xl:gap-6">
        <Configuration files={files} settings={settings} change={setSettings}
          reset={() => setSettings(files.includes(defaults.dataFile) ? defaults : { ...defaults, dataFile: files[0] })}
          run={() => void run(settings)} stop={() => active.current?.abort()} running={!!progress} />
        <div className="flex min-w-0 flex-col gap-4">
          {progress && <p role="status" className="panel flex items-center gap-3 p-4 text-sm">
            <LoaderCircle className="size-4 shrink-0 animate-spin text-primary" />{progress}
          </p>}
          {stopped && <p role="status" className="panel p-4 text-sm">Solver stopped.</p>}
          {errors.length > 0 && <div role="alert" className="panel p-4 text-sm text-destructive">
            {errors.map(message => <p key={message}>{message}</p>)}
            {!files.length && <button className="mt-2 underline" onClick={() => location.reload()}>Retry</button>}
          </div>}
          {results.length > 0 && <Results results={results} selected={selected} select={setSelected} example={example} />}
        </div>
      </main>
    </>
  );
}

createRoot(document.getElementById("root")!).render(<App />);
