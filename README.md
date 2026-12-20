# TSPSA

A simulated annealing solver for the Travelling Salesman Problem, based on Joshua Woolf's 2011 UKZN Computer Science Honours project.

The React 19 client uses TypeScript, shadcn/ui, Tailwind CSS 4 and Vite. Bun runs the HTTP API and a separate solver worker for each active run.

## Development

Use Bun 1.5.0 from the repository root.

```sh
bun install --frozen-lockfile
bun run dev
```

Open [127.0.0.1:3000](http://127.0.0.1:3000). Vite provides hot reload and proxies requests under `/api` to the Bun server on port 3001.

On page load, the app runs a 100-city example using `kroA100.tsp`, exponential cooling and chain reversal. Each run starts with a random tour. To compare strategies, select a dataset, check one or more cooling schedules and mutation modes, then run the solver. It runs every selected combination in sequence. Stopping a batch keeps the results that have already finished.

Each completed configuration gets a color shared by its tour, fitness and temperature curves. Check or uncheck rows to filter all plots, choose **Only** to isolate one result, or **Show all** to restore the comparison. Curves end at each run's final iteration. The hover readout interpolates between plotted samples and marks shorter runs as finished.

Fitness is the Euclidean length of the closed tour in dataset coordinates. Lower is better. The solver uses this distance for all 83 datasets, including TSPLIB files that specify other distance conventions.

## Production

```sh
bun run start
```

This builds the client into `dist/` and serves it alongside the API on port 3000. Set `PORT` to change the port. To serve an existing build, run `bun src/server.ts`.

Alternatively, run the multi-stage Docker build from the repository root.

```sh
docker build -t tspsa .
docker run --rm -p 3000:3000 tspsa
```

## Tests

```sh
bun run check
bun run test:e2e
```

The first command type-checks the project, runs the Bun unit tests and builds the client. The second runs Playwright against a production build with the real solver on port 4173. It uses installed Google Chrome by default. To use Playwright's Chromium instead, run `bunx playwright install chromium` and `PLAYWRIGHT_CHANNEL=chromium bun run test:e2e`.

## Solver performance

Run `bun run bench` to benchmark four schedule and mutation pairs on datasets ranging from 100 to 7,397 cities. Pass dataset names without extensions to narrow the run, for example `bun run bench pcb442 vm1748`.

Each case uses a fixed seed and 100,000 iterations. The benchmark reports the median of three runs after a warmup, plus the final distance and a tour hash for comparing revisions. Timing includes parsing, initialization, solving and full logging. File reads, HTTP, worker startup and rendering are excluded.

The solver stores city coordinates and scores the edges at the boundaries of a proposed swap or reversal. It checks near ties with full tour sums to preserve the original floating-point acceptance decisions. Accepted segment moves still take time proportional to the segment length. The solver recomputes the full distance for the final result.

## Source and API

- `src/client/` contains the React app, charts and streaming client. The local shadcn/ui components live under `components/ui/`.
- `src/server.ts` serves static files and handles `GET /api/files` and `POST /api/run`.
- `src/server/types.ts` defines the shared request, result, settings and event types.
- `src/server/worker.ts` calls the solver in `src/server/runner.ts`. Disconnecting the stream stops the worker.
- `data/` contains the benchmark files.

The run endpoint accepts a JSON body with `dataFile`, `coolingSchedule`, `mutationMode` and optional parameter overrides in `params`. It sends server-sent events named `progress`, `result` or `error`. The result includes the initial tour distance, every tenth iteration and the last iteration in its log. The chart requests `/api/run?sampled=1` to keep at most 2,000 points in memory. The solver doubles the sampling interval as needed, preserves both endpoints and sends progress every 10,000 iterations regardless of sampling.
