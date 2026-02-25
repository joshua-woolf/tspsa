// ── DOM refs ──────────────────────────────────────────────────────────────────

const dataFileSelect = document.getElementById("dataFile");
const runBtn         = document.getElementById("runBtn");
const statusEl       = document.getElementById("status");
const resultsSection = document.getElementById("resultsSection");
const resultCards    = document.getElementById("resultCards");
const tourCanvas     = document.getElementById("tourCanvas");
const fitnessCanvas  = document.getElementById("fitnessCanvas");

const allResults = [];

// ── Utilities ─────────────────────────────────────────────────────────────────

function setStatus(text, cls = "") {
  statusEl.textContent = text;
  statusEl.className = "status " + cls;
}

function getChecked(name) {
  return Array.from(document.querySelectorAll(`input[name="${name}"]:checked`))
    .map((el) => el.value);
}

function getParams() {
  const num = (id, fallback) => {
    const val = parseFloat(document.getElementById(id)?.value);
    return isNaN(val) ? fallback : val;
  };
  return {
    maxTemperature:      num("p-maxTemp",         100_000),
    maxIterations:       num("p-maxIter",         10_000_000),
    maxStagnant:         num("p-maxStagnant",     50_000),
    exponentialRate:     num("p-expRate",         0.99),
    adaptiveStepCoef:    num("p-adaptStepCoef",   0.29),
    adaptiveProbInitial: num("p-adaptProbInit",   0.5),
    adaptiveProbDelta:   num("p-adaptProbDelta",  0.01),
    adaptiveProbMin:     num("p-adaptProbMin",    0.1),
    adaptiveProbMax:     num("p-adaptProbMax",    0.9),
  };
}

/**
 * Prepares a canvas for HiDPI drawing and fills it with the background colour.
 * Returns the 2D context plus the logical (CSS) dimensions.
 */
function setupCanvas(canvas) {
  const dpr = window.devicePixelRatio || 1;
  const w   = canvas.clientWidth;
  const h   = canvas.clientHeight;
  canvas.width  = w * dpr;
  canvas.height = h * dpr;
  const ctx = canvas.getContext("2d");
  ctx.scale(dpr, dpr);
  ctx.fillStyle = "#0f1117";
  ctx.fillRect(0, 0, w, h);
  return { ctx, w, h };
}

/**
 * Down-samples a log array to at most `maxPoints` entries, always keeping the
 * first and last entries to preserve the full range on the chart.
 */
function sampleLog(log, maxPoints = 2000) {
  if (log.length <= maxPoints) return log;
  const step = Math.ceil(log.length / maxPoints);
  return log.filter((_, i) => i % step === 0 || i === log.length - 1);
}

// ── API ───────────────────────────────────────────────────────────────────────

/**
 * Yields parsed SSE events `{ event, data }` from a streaming fetch Response.
 * Uses the ReadableStream async-iterator API (Chrome 89+, Firefox 110+).
 */
async function* parseSSEStream(response) {
  const decoder = new TextDecoder();
  let buffer = "";

  for await (const chunk of response.body) {
    buffer += decoder.decode(chunk, { stream: true });

    // SSE events are separated by double newlines
    const parts = buffer.split("\n\n");
    buffer = parts.pop() ?? ""; // last part may be incomplete

    for (const part of parts) {
      const event   = part.match(/^event: (\w+)/m)?.[1];
      const rawData = part.match(/^data: (.+)/m)?.[1];
      if (event && rawData) yield { event, data: JSON.parse(rawData) };
    }
  }
}

/**
 * Runs one cooling-schedule + mutation-mode combination.
 * Emits live progress via setStatus; resolves with the final result object.
 */
async function runAlgorithm(dataFile, schedule, mutation, params) {
  const response = await fetch("/api/run", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ dataFile, coolingSchedule: schedule, mutationMode: Number(mutation), params }),
  });

  for await (const { event, data } of parseSSEStream(response)) {
    if (event === "progress") {
      setStatus(
        `Running ${schedule} + ${mutation}: iteration ${data.iteration.toLocaleString()}, fitness ${data.fitness.toFixed(1)}`,
        "running",
      );
    } else if (event === "result") {
      return data;
    } else if (event === "error") {
      throw new Error(data.error);
    }
  }
  throw new Error("Stream ended without result");
}

// ── Initialisation ────────────────────────────────────────────────────────────

async function loadFiles() {
  const files = await fetch("/api/files").then((r) => r.json());
  dataFileSelect.innerHTML = "";
  for (const f of files) {
    const opt = Object.assign(document.createElement("option"), { value: f, textContent: f });
    dataFileSelect.appendChild(opt);
  }
}

// ── Run handler ───────────────────────────────────────────────────────────────

runBtn.addEventListener("click", async () => {
  const dataFile  = dataFileSelect.value;
  const schedules = getChecked("cs");
  const mutations = getChecked("mm");
  const params    = getParams();

  if (!dataFile) {
    setStatus("Select a data file first.");
    return;
  }
  if (!schedules.length || !mutations.length) {
    setStatus("Select at least one cooling schedule and one mutation mode.");
    return;
  }

  runBtn.disabled = true;
  allResults.length = 0;
  resultCards.innerHTML = "";
  resultsSection.hidden = false;

  // Build all combinations: every cooling schedule × every mutation mode
  const combos = schedules.flatMap((schedule) => mutations.map((mutation) => ({ schedule, mutation })));

  for (let i = 0; i < combos.length; i++) {
    const { schedule, mutation } = combos[i];
    setStatus(`Running ${i + 1}/${combos.length}: ${schedule} + ${mutation}…`, "running");

    try {
      const result = await runAlgorithm(dataFile, schedule, mutation, params);
      allResults.push(result);
      addResultCard(result, allResults.length - 1);
      showResult(allResults.length - 1);
    } catch (err) {
      setStatus(`Error: ${err.message}`);
    }
  }

  setStatus("Testing complete.", "done");
  runBtn.disabled = false;
});

// ── Results UI ────────────────────────────────────────────────────────────────

function addResultCard(result, index) {
  const card = document.createElement("div");
  card.className = "result-card";
  card.dataset.index = index;
  card.innerHTML = `
    <span class="label">${result.algorithm} + ${result.mutationMode}</span>
    <div class="meta">
      <span>Fitness: <span class="value">${result.finalFitness.toFixed(2)}</span></span>
      <span>Iterations: <span class="value">${result.iterations.toLocaleString()}</span></span>
      <span>File: <span class="value">${result.dataFile}</span></span>
    </div>
  `;
  card.addEventListener("click", () => showResult(index));
  resultCards.appendChild(card);
}

function showResult(index) {
  document.querySelectorAll(".result-card")
    .forEach((c) => c.classList.toggle("active", c.dataset.index === String(index)));

  const result = allResults[index];
  drawTour(result);
  drawFitnessChart(result);
}

// ── Canvas: Tour visualisation ────────────────────────────────────────────────

function drawTour(result) {
  const { ctx, w, h } = setupCanvas(tourCanvas);
  const { locations, tour } = result;
  if (!locations?.length) return;

  // Build a uniform coordinate transform that fits all nodes within the canvas
  const xs    = locations.map(([x]) => x);
  const ys    = locations.map(([, y]) => y);
  const minX  = Math.min(...xs), maxX = Math.max(...xs);
  const minY  = Math.min(...ys), maxY = Math.max(...ys);
  const pad   = 30;
  const scale = Math.min((w - 2 * pad) / (maxX - minX || 1), (h - 2 * pad) / (maxY - minY || 1));
  const offX  = pad + ((w - 2 * pad) - (maxX - minX) * scale) / 2;
  const offY  = pad + ((h - 2 * pad) - (maxY - minY) * scale) / 2;

  // Flip Y so that geographic north points up
  const toCanvasX = (x) => offX + (x - minX) * scale;
  const toCanvasY = (y) => offY + (maxY - y) * scale;

  // Draw tour edges
  ctx.strokeStyle = "rgba(108, 140, 255, 0.4)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  tour.forEach((nodeIndex, i) => {
    const [x, y] = locations[nodeIndex];
    i === 0 ? ctx.moveTo(toCanvasX(x), toCanvasY(y))
            : ctx.lineTo(toCanvasX(x), toCanvasY(y));
  });
  ctx.lineTo(toCanvasX(locations[tour[0]][0]), toCanvasY(locations[tour[0]][1])); // closing edge
  ctx.stroke();

  // Draw city nodes
  const nodeRadius = Math.max(1.5, Math.min(4, 200 / locations.length));
  ctx.fillStyle = "#6c8cff";
  for (const [x, y] of locations) {
    ctx.beginPath();
    ctx.arc(toCanvasX(x), toCanvasY(y), nodeRadius, 0, Math.PI * 2);
    ctx.fill();
  }
}

// ── Canvas: Fitness chart ─────────────────────────────────────────────────────

function drawFitnessChart(result) {
  const { ctx, w, h } = setupCanvas(fitnessCanvas);
  const entries = sampleLog(result.log ?? []);
  if (entries.length < 2) return;

  const pad          = { top: 20, right: 20, bottom: 40, left: 60 };
  const plotW        = w - pad.left - pad.right;
  const plotH        = h - pad.top  - pad.bottom;
  const totalIter    = entries.at(-1).iteration;
  const fitnessValues = entries.map((e) => e.fitness);
  const minFitness   = Math.min(...fitnessValues);
  const maxFitness   = Math.max(...fitnessValues);
  const fitnessRange = maxFitness - minFitness || 1;

  const toPlotX = (iteration) => pad.left + (iteration / totalIter) * plotW;
  const toPlotY = (fitness)   => pad.top + plotH - ((fitness - minFitness) / fitnessRange) * plotH;

  // Horizontal grid lines + Y-axis labels
  ctx.strokeStyle = "rgba(42, 45, 58, 0.8)";
  ctx.lineWidth   = 0.5;
  ctx.fillStyle   = "#8b8fa3";
  ctx.font        = "11px -apple-system, system-ui, sans-serif";
  ctx.textAlign   = "right";
  const gridLines = 4;
  for (let i = 0; i <= gridLines; i++) {
    const y         = pad.top + (plotH / gridLines) * i;
    const labelValue = maxFitness - (fitnessRange / gridLines) * i;
    ctx.beginPath();
    ctx.moveTo(pad.left, y);
    ctx.lineTo(pad.left + plotW, y);
    ctx.stroke();
    ctx.fillText(labelValue.toFixed(0), pad.left - 8, y + 4);
  }

  // X-axis labels
  ctx.textAlign = "center";
  ctx.fillText("0",                       pad.left,             h - pad.bottom + 20);
  ctx.fillText(totalIter.toLocaleString(), pad.left + plotW,     h - pad.bottom + 20);
  ctx.fillText("Iterations",              pad.left + plotW / 2, h - 6);

  // Fitness line
  ctx.strokeStyle = "#6c8cff";
  ctx.lineWidth   = 1.5;
  ctx.beginPath();
  entries.forEach(({ iteration, fitness }, i) => {
    i === 0 ? ctx.moveTo(toPlotX(iteration), toPlotY(fitness))
            : ctx.lineTo(toPlotX(iteration), toPlotY(fitness));
  });
  ctx.stroke();

  // Final fitness annotation
  const lastEntry = entries.at(-1);
  ctx.fillStyle = "#4ade80";
  ctx.font      = "bold 12px -apple-system, system-ui, sans-serif";
  ctx.textAlign = "left";
  ctx.fillText(`Final: ${lastEntry.fitness.toFixed(2)}`, toPlotX(lastEntry.iteration) - 80, toPlotY(lastEntry.fitness) - 10);
}

// ── Parameters reset ──────────────────────────────────────────────────────────

const PARAM_DEFAULTS = {
  "p-maxTemp":        100000,
  "p-maxIter":        10000000,
  "p-maxStagnant":    50000,
  "p-expRate":        0.99,
  "p-adaptStepCoef":  0.29,
  "p-adaptProbInit":  0.5,
  "p-adaptProbDelta": 0.01,
  "p-adaptProbMin":   0.1,
  "p-adaptProbMax":   0.9,
};

document.getElementById("resetParamsBtn").addEventListener("click", (e) => {
  e.stopPropagation(); // prevent toggling the <details> open/closed
  for (const [id, value] of Object.entries(PARAM_DEFAULTS)) {
    document.getElementById(id).value = value;
  }
});

// ── Boot ──────────────────────────────────────────────────────────────────────

loadFiles();
