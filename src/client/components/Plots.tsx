import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { ChartNoAxesCombined, Expand, LocateFixed, Minus, Plus, Route } from "lucide-react";
import { count, distance } from "@/lib/solver";
import type { RunResult } from "../../server/types";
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

function TourPlot({ result, expanded = false }: { result: RunResult; expanded?: boolean }) {
  const { ref, width, height } = useSize();
  const { locations, tour } = result;
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const points = useMemo(() => {
    const xs = locations.map(([x]) => x);
    const ys = locations.map(([, y]) => y);
    const minX = Math.min(...xs), maxX = Math.max(...xs);
    const minY = Math.min(...ys), maxY = Math.max(...ys);
    const scale = Math.min((width - 48) / (maxX - minX || 1), (height - 56) / (maxY - minY || 1));
    return tour.map(i => [
      width / 2 + (xs[i] - (minX + maxX) / 2) * scale,
      height / 2 - (ys[i] - (minY + maxY) / 2) * scale,
    ]);
  }, [locations, tour, width, height]);
  const radius = Math.min(width < 500 ? 3 : 4.5, Math.max(1, 50 / Math.sqrt(tour.length)));
  const [startX, startY] = points[0];
  const reset = () => { setZoom(1); setOffset({ x: 0, y: 0 }); };
  return (
    <div className={`plot-grid relative overflow-hidden ${expanded ? "h-[75dvh]" : "h-[clamp(17rem,33vw,28rem)]"}`}>
      <div ref={ref} className="absolute inset-0 bottom-10 sm:right-10 sm:bottom-0 sm:left-10">
        <svg className={`size-full ${zoom > 1 ? "touch-none cursor-grab active:cursor-grabbing" : ""}`}
          role="img" aria-label={`Closed tour of ${count(tour.length)} cities in ${result.dataFile}`}
          onPointerDown={e => { if (zoom > 1) e.currentTarget.setPointerCapture(e.pointerId); }}
          onPointerMove={e => {
            if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
            const limit = (n: number, range: number) => Math.sign(n) * Math.min(Math.abs(n), range * (zoom - 1) / 2);
            setOffset(o => ({ x: limit(o.x + e.movementX, width), y: limit(o.y + e.movementY, height) }));
          }}>
          <g transform={`translate(${offset.x + width * (1 - zoom) / 2} ${offset.y + height * (1 - zoom) / 2}) scale(${zoom})`}>
            <polygon points={points.join(" ")} fill="none" stroke="var(--route)" strokeLinejoin="round"
              strokeWidth={Math.min(2.25, radius) / zoom} />
            <g fill="var(--city)" stroke="var(--card)" strokeWidth={Math.min(1.4, radius / 3) / zoom}>
              {points.map(([x, y], i) => <circle key={i} cx={x} cy={y} r={radius / zoom} />)}
            </g>
            <circle cx={startX} cy={startY} r={11 / zoom} fill="var(--start)" opacity=".22" />
            <circle cx={startX} cy={startY} r={6.5 / zoom} fill="var(--start)" stroke="var(--card)" strokeWidth={2 / zoom} />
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

export function Tour({ result }: { result: RunResult }) {
  return (
    <section className="panel overflow-hidden">
      <div className="flex h-14 items-center gap-3 border-b px-4 sm:px-5">
        <h2 className="panel-title"><Route />Tour visualization</h2>
        <div className="ml-auto hidden items-center gap-4 text-xs text-muted-foreground sm:flex">
          <span className="flex items-center gap-1.5"><span className="size-2 rounded-full bg-(--city)" />City</span>
          <span className="flex items-center gap-1.5"><span className="size-2 rounded-full bg-(--start)" />Start</span>
          <span className="h-4 border-r" />
        </div>
        <Dialog>
          <DialogTrigger asChild>
            <Button size="icon-sm" variant="ghost" aria-label="Expand tour" className="-mr-1 max-sm:ml-auto"><Expand /></Button>
          </DialogTrigger>
          <DialogContent className="bg-card sm:max-w-[94vw]" aria-describedby={undefined}>
            <DialogTitle>Tour visualization · {result.dataFile}</DialogTitle>
            <TourPlot result={result} expanded />
          </DialogContent>
        </Dialog>
      </div>
      <TourPlot result={result} />
    </section>
  );
}

const compact = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 });

export function Convergence({ result }: { result: RunResult }) {
  const { ref, width, height } = useSize();
  const [metric, setMetric] = useState<"fitness" | "temperature">("fitness");
  const [cursor, setCursor] = useState<number>();
  const { log, iterations } = result;
  const left = 53, right = width - 25, bottom = height - 29;
  const max = Math.max(...log.map(entry => entry[metric]), 1);
  const unit = 10 ** Math.floor(Math.log10(max / 4));
  const top = Math.ceil(max / (4 * unit)) * 4 * unit;
  const x = (iteration: number) => left + (right - left) * iteration / iterations;
  const y = (value: number) => bottom - (bottom - 12) * value / top;
  const path = log.map(e => `${x(e.iteration)},${y(e[metric])}`).join(" ");
  const ticks = width < 540 ? 4 : 8;
  const entry = cursor == null ? null : log[Math.round(cursor * (log.length - 1))];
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
      <div ref={ref} className="relative mx-2 h-44">
        <svg className="size-full" role="img" aria-label={`${metric} over ${count(iterations)} iterations`}
          onPointerLeave={() => setCursor(undefined)}
          onPointerMove={e => setCursor(Math.max(0, Math.min(1, (e.nativeEvent.offsetX - left) / (right - left))))}>
          <defs>
            <linearGradient id="area" x1="0" x2="0" y1="0" y2="1">
              <stop stopColor="var(--route)" stopOpacity=".25" />
              <stop offset="1" stopColor="var(--route)" stopOpacity=".02" />
            </linearGradient>
          </defs>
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
          <polygon points={`${left},${bottom} ${path} ${right},${bottom}`} fill="url(#area)" />
          <polyline points={path} fill="none" stroke="var(--route)" strokeWidth="2" strokeLinejoin="round" />
          {entry && <line x1={x(entry.iteration)} x2={x(entry.iteration)} y1="10" y2={bottom} stroke="var(--muted-foreground)" strokeDasharray="4 3" />}
          <circle cx={x(entry?.iteration ?? iterations)} cy={y((entry ?? log.at(-1)!)[metric])} r="4.5" fill="var(--route)" stroke="var(--card)" strokeWidth="2" />
        </svg>
        {entry && <div className="pointer-events-none absolute top-3 rounded-lg border bg-card px-3 py-2 text-xs shadow-md"
          style={{ left: Math.min(width - 158, Math.max(0, x(entry.iteration) - 68)) }}>
          Iteration {count(entry.iteration)}<br /><b className="capitalize">{metric} {distance(entry[metric])}</b>
        </div>}
      </div>
      <p className="pb-1 text-center text-xs text-muted-foreground">Iterations</p>
    </section>
  );
}
