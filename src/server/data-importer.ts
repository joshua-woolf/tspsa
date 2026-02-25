export interface TSPData {
  locations: number[][];
  distances: Float64Array;
}

export function parseTSPFile(content: string): TSPData {
  const lines = content.split(/\r?\n/);
  let inCoordSection = false;
  const coords: [number, number][] = [];

  for (const raw of lines) {
    const line = raw.trim();
    if (line === "EOF") break;
    if (line === "NODE_COORD_SECTION") {
      inCoordSection = true;
      continue;
    }
    if (!inCoordSection) continue;

    const parts = line.split(/\s+/);
    if (parts.length >= 3) {
      const x = parseFloat(parts[1]);
      const y = parseFloat(parts[2]);
      coords.push([x, y]);
    }
  }

  const n = coords.length;
  const locations = coords.map(([x, y]) => [x, y]);

  // Build flat distance matrix for cache-friendly access
  const distances = new Float64Array(n * n);
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      const dx = coords[j][0] - coords[i][0];
      const dy = coords[j][1] - coords[i][1];
      const d = Math.sqrt(dx * dx + dy * dy);
      distances[i * n + j] = d;
      distances[j * n + i] = d;
    }
  }

  return { locations, distances };
}
