import { useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ChartNoAxesCombined, Expand, LocateFixed, Minus, Plus, Route } from "lucide-react";
import { count, distance } from "@/lib/solver";
import { valueAt, type Metric, type Series } from "@/lib/comparison";
import { CoolingSchedule, coolingScheduleLabel } from "../../server/types";
import { Button } from "./ui/button";
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from "./ui/dialog";

function useSize() {
  const ref = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  useLayoutEffect(() => {
    const observer = new ResizeObserver(([{ contentRect }]) => {
      setSize({ width: contentRect.width, height: contentRect.height });
    });
    observer.observe(ref.current!);
    return () => observer.disconnect();
  }, []);
  return { ref, ...size };
}

function NoRuns() {
  return <p className="grid h-44 place-items-center px-4 text-center text-sm text-muted-foreground">
    Check a configuration above to show its results.
  </p>;
}

function TourPlot({ runs, expanded = false }: { runs: Series[]; expanded?: boolean }) {
  const { ref, width, height } = useSize();
  const { locations, tour, dataFile } = runs[0];
  const solo = runs.length === 1;
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const points = useMemo(() => {
    const xs = locations.map(([x]) => x);
    const ys = locations.map(([, y]) => y);
    const minX = Math.min(...xs), maxX = Math.max(...xs);
    const minY = Math.min(...ys), maxY = Math.max(...ys);
    const scale = Math.min((width - 48) / (maxX - minX || 1), (height - 56) / (maxY - minY || 1));
    return locations.map((_, i) => [
      width / 2 + (xs[i] - (minX + maxX) / 2) * scale,
      height / 2 - (ys[i] - (minY + maxY) / 2) * scale,
    ]);
  }, [locations, width, height]);
  const routes = useMemo(() => runs.map(run => ({
    ...run, points: run.tour.map(i => points[i]).join(" "),
  })), [runs, points]);
  const radius = Math.min(width < 500 ? 3 : 4.5, Math.max(1, 50 / Math.sqrt(tour.length)));
  const [startX, startY] = points[tour[0]];
  const reset = () => { setZoom(1); setOffset({ x: 0, y: 0 }); };
  return (
    <div className={`plot-grid relative overflow-hidden ${expanded ? "h-[75dvh]" : "h-[clamp(17rem,33vw,28rem)]"}`}>
      <div ref={ref} className="absolute inset-0 bottom-10 sm:right-10 sm:bottom-0 sm:left-10">
        <svg className={`size-full ${zoom > 1 ? "touch-none cursor-grab active:cursor-grabbing" : ""}`}
          role="img" aria-label={`${solo ? "Closed tour" : runs.length + " tours"} of ${count(tour.length)} cities in ${dataFile}`}
          onPointerDown={e => { if (zoom > 1) e.currentTarget.setPointerCapture(e.pointerId); }}
          onPointerMove={e => {
            if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
            const limit = (n: number, range: number) => Math.sign(n) * Math.min(Math.abs(n), range * (zoom - 1) / 2);
            setOffset(o => ({ x: limit(o.x + e.movementX, width), y: limit(o.y + e.movementY, height) }));
          }}>
          <g transform={`translate(${offset.x + width * (1 - zoom) / 2} ${offset.y + height * (1 - zoom) / 2}) scale(${zoom})`}>
            {routes.map(run => (
              <polygon key={run.label} aria-label={run.label} points={run.points} fill="none"
                stroke={run.color} strokeLinejoin="round" opacity={solo ? 1 : Math.max(0.44, 1.35 / Math.sqrt(runs.length))}
                strokeWidth={Math.min(solo ? 2.25 : 1.8, radius) / zoom} />
            ))}
            <g fill={solo ? runs[0].color : "var(--muted-foreground)"} stroke="var(--card)" strokeWidth={Math.min(1.4, radius / 3) / zoom}>
              {points.map(([x, y], i) => <circle key={i} cx={x} cy={y} r={radius / zoom} />)}
            </g>
            {solo && <>
              <circle cx={startX} cy={startY} r={11 / zoom} fill="var(--start)" opacity=".22" />
              <circle cx={startX} cy={startY} r={6.5 / zoom} fill="var(--start)" stroke="var(--card)" strokeWidth={2 / zoom} />
            </>}
          </g>
        </svg>
      </div>
      <div className="absolute right-3 bottom-3 flex rounded-lg border bg-card p-0.5 text-muted-foreground shadow-sm sm:flex-col">
        <Button variant="ghost" size="icon-sm" aria-label="Zoom in" disabled={zoom >= 8} onClick={() => setZoom(zoom * 2)}><Plus /></Button>
        <Button variant="ghost" size="icon-sm" aria-label="Zoom out" disabled={zoom === 1} onClick={() => {
          setZoom(zoom / 2);
          const ratio = (zoom / 2 - 1) / (zoom - 1);
          setOffset({ x: offset.x * ratio, y: offset.y * ratio });
        }}><Minus /></Button>
        <Button variant="ghost" size="icon-sm" aria-label="Fit tour" onClick={reset}><LocateFixed /></Button>
      </div>
    </div>
  );
}

export function Tour({ runs, file, filters }: { runs: Series[]; file: string; filters: ReactNode }) {
  const solo = runs.length === 1;
  return (
    <section className="panel overflow-hidden">
      <div className="flex h-14 items-center gap-3 border-b px-4 sm:px-5">
        <h2 className="panel-title"><Route />Tour visualization</h2>
        <div className="ml-auto hidden items-center gap-4 text-xs text-muted-foreground sm:flex">
          <span className="flex items-center gap-1.5"><span className="size-2 rounded-full" style={{ background: solo ? runs[0].color : "var(--muted-foreground)" }} />City</span>
          {solo && <span className="flex items-center gap-1.5"><span className="size-2 rounded-full bg-(--start)" />Start</span>}
          <span className="h-4 border-r" />
        </div>
        <Dialog>
          <DialogTrigger asChild>
            <Button size="icon-sm" variant="ghost" disabled={!runs.length} aria-label="Expand tour" className="-mr-1 max-sm:ml-auto"><Expand /></Button>
          </DialogTrigger>
          <DialogContent className="bg-card sm:max-w-[94vw]" aria-describedby={undefined}>
            <DialogTitle>Tour visualization · {file}</DialogTitle>
            {filters && <details className="min-w-0">
              <summary className="cursor-pointer text-sm font-medium text-primary">Filter configurations ({runs.length} visible)</summary>
              {filters}
            </details>}
            {runs.length ? <TourPlot runs={runs} expanded /> : <NoRuns />}
          </DialogContent>
        </Dialog>
      </div>
      {runs.length ? <TourPlot runs={runs} /> : <NoRuns />}
    </section>
  );
}

const compact = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 });
const fixedSchedules = [CoolingSchedule.LINEAR, CoolingSchedule.EXPONENTIAL].map(coolingScheduleLabel);

export function Convergence({ runs }: { runs: Series[] }) {
  const [metric, setMetric] = useState<Metric>("fitness");
  return (
    <section className="panel pb-2">
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 sm:px-5">
        <h2 className="panel-title"><ChartNoAxesCombined />Convergence</h2>
        <div className="flex rounded-lg bg-muted p-0.5">
          {(["fitness", "temperature"] as const).map(key => (
            <button key={key} className="rounded-md px-2.5 py-1 text-xs font-medium text-muted-foreground capitalize aria-pressed:bg-card aria-pressed:text-foreground aria-pressed:shadow-sm"
              aria-pressed={key === metric} onClick={() => setMetric(key)}>{key}</button>
          ))}
        </div>
      </div>
      {runs.length ? <LineChart runs={runs} metric={metric} /> : <NoRuns />}
    </section>
  );
}

function LineChart({ runs, metric }: { runs: Series[]; metric: Metric }) {
  const { ref, width, height } = useSize();
  const [cursor, setCursor] = useState<number>();
  const left = 53, right = width - 25, bottom = height - 29;
  const iterations = Math.max(...runs.map(run => run.iterations));
  const top = useMemo(() => {
    const max = Math.max(1, ...runs.map(run => Math.max(...run.log.map(e => e[metric]))));
    const unit = 10 ** Math.floor(Math.log10(max / 4));
    return Math.ceil(max / (4 * unit)) * 4 * unit;
  }, [runs, metric]);
  const x = (iteration: number) => left + (right - left) * iteration / iterations;
  const y = (value: number) => bottom - (bottom - 12) * value / top;
  const lines = useMemo(() => {
    // Linear and exponential temperatures don't depend on mutation mode.
    // Draw the longest curve first, then alternate colors on shared stretches.
    const order = metric === "temperature" ? [...runs].sort((a, b) => b.iterations - a.iterations) : runs;
    return order.map(run => {
      const shared = metric === "temperature" && fixedSchedules.includes(run.algorithm)
        ? order.filter(other => other.algorithm === run.algorithm)
        : [run];
      const position = shared.indexOf(run);
      return {
        run, path: run.log.map(e => `${x(e.iteration)},${y(e[metric])}`).join(" "),
        dash: position > 0 ? `8 ${8 * (shared.length - 1)}` : undefined,
        offset: -8 * position,
      };
    });
  }, [runs, metric, iterations, top, right, bottom]);
  const ticks = width < 540 ? 4 : 8;
  const at = cursor == null ? undefined : Math.round(cursor * iterations);
  const samples = at == null ? [] : runs.map(run => ({ ...run, value: valueAt(run.log, metric, at) }));
  const solo = runs.length === 1;
  return (
    <>
      <div ref={ref} className="relative mx-2 h-44">
        <svg className="size-full" role="img" aria-label={`${metric} over ${count(iterations)} iterations`}
          onPointerLeave={() => setCursor(undefined)}
          onPointerMove={e => setCursor(Math.max(0, Math.min(1, (e.nativeEvent.offsetX - left) / (right - left))))}>
          <g fontSize="11" fill="var(--muted-foreground)">
            {[0, 1, 2, 3, 4].map(i => (
              <g key={i} transform={`translate(0 ${y(i * top / 4)})`}>
                <text x={left - 10} y="4" textAnchor="end">{compact.format(i * top / 4)}</text>
                <line x1={left} x2={right} stroke="var(--border)" strokeDasharray={i ? "4 4" : ""} />
              </g>
            ))}
            {Array.from({ length: ticks + 1 }, (_, i) => (
              <text key={i} x={x(iterations * i / ticks)} y={bottom + 20} textAnchor="middle">
                {compact.format(Math.round(iterations * i / ticks))}
              </text>
            ))}
          </g>
          {solo && <>
            <defs>
              <linearGradient id="area" x1="0" x2="0" y1="0" y2="1">
                <stop stopColor={runs[0].color} stopOpacity=".25" />
                <stop offset="1" stopColor={runs[0].color} stopOpacity=".02" />
              </linearGradient>
            </defs>
            <polygon points={`${left},${bottom} ${lines[0].path} ${right},${bottom}`} fill="url(#area)" />
          </>}
          {lines.map(({ run, path, dash, offset }) => (
            <polyline key={run.label} aria-label={run.label} points={path} fill="none" stroke={run.color} strokeWidth={solo ? 2 : 1.75}
              strokeDasharray={dash} strokeDashoffset={offset} strokeLinejoin="round" />
          ))}
          {runs.map(run => (
            <circle key={run.label} cx={x(run.iterations)} cy={y(run.log.at(-1)![metric])} r="4" fill={run.color} stroke="var(--card)" strokeWidth="1.5" />
          ))}
          {at != null && <>
            <line x1={x(at)} x2={x(at)} y1="10" y2={bottom} stroke="var(--muted-foreground)" strokeDasharray="4 3" />
            {samples.map(sample => sample.value != null && (
              <circle key={sample.label} cx={x(at)} cy={y(sample.value)} r="4" fill={sample.color} stroke="var(--card)" strokeWidth="1.5" />
            ))}
          </>}
        </svg>
        {at != null && <div role="tooltip" className="pointer-events-none absolute bottom-9 z-10 max-w-full space-y-1 rounded-lg border bg-card px-3 py-2 text-xs shadow-md"
          style={x(at) > width / 2 ? { left: 4 } : { right: 4 }}>
          <b className="capitalize">{metric}</b> · Iteration {count(at)}
          {samples.map(sample => (
            <div key={sample.label} className="flex items-center gap-2">
              <span className="size-2 shrink-0 rounded-full" style={{ background: sample.color }} />
              {sample.label}
              <span className="ml-auto font-medium tabular-nums">{sample.value == null ? "Finished" : distance(sample.value)}</span>
            </div>
          ))}
        </div>}
      </div>
      <p className="pb-1 text-center text-xs text-muted-foreground">Iterations</p>
    </>
  );
}
