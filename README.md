# TSPSA — Modernized

Simulated Annealing solver for the Travelling Salesman Problem, with a web interface.
TypeScript + Bun rewrite of the original 2011 Java/Swing Honours Project (UKZN, Joshua Woolf).

## Running with Docker

**Build the image** (run from the `modernization/` directory):

```bash
docker build -t tspsa .
```

**Run the container:**

```bash
docker run -p 3000:3000 tspsa
```

Then open [http://localhost:3000](http://localhost:3000) in your browser.

**Stop the container:**

```bash
docker ps                        # find the container ID
docker stop <container-id>
```

### Run in the background

```bash
docker run -d -p 3000:3000 --name tspsa tspsa
docker stop tspsa
```

### Use a different port

```bash
docker run -p 8080:3000 tspsa   # app available at http://localhost:8080
```

---

## Running without Docker

**Prerequisites:** [Bun](https://bun.sh) v1.0+

Install dependencies and start the dev server (with live reload):

```bash
cd modernization
bun install
bun run dev
```

Or start without live reload:

```bash
bun run start
```

The server listens on [http://localhost:3000](http://localhost:3000).

---

## Project structure

```
modernization/
├── README.md
├── Dockerfile
├── .dockerignore
├── package.json
├── tsconfig.json
├── data/                        # 83 TSPLIB benchmark datasets (.tsp)
└── src/
    ├── server.ts                # Bun HTTP server + SSE streaming
    ├── server/
    │   ├── types.ts             # Shared types, enums, AlgorithmParams
    │   ├── sa.ts                # Abstract SA base class
    │   ├── linear-sa.ts         # Linear cooling schedule
    │   ├── exponential-sa.ts
    │   ├── adaptive-step-sa.ts
    │   ├── adaptive-probability-sa.ts
    │   ├── mutator.ts           # Swap / reverse mutation operations
    │   ├── data-importer.ts     # TSPLIB file parser
    │   └── runner.ts            # Orchestrates a single run
    └── public/
        ├── index.html
        ├── style.css
        └── app.js
```
