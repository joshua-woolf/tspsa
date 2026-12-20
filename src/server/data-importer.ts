export interface TSPData {
  locations: number[][];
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

  return { locations: coords };
}
