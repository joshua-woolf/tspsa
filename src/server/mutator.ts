// A tour is a permutation of city indices. Keep coordinates packed for the hot
// edge lookups without allocating a quadratic distance matrix.
export class Tour {
  private readonly xy: Float64Array;

  constructor(locations: number[][], readonly order: Int32Array) {
    this.xy = new Float64Array(2 * locations.length);
    for (let i = 0; i < locations.length; i++) {
      this.xy[2 * i] = locations[i][0];
      this.xy[2 * i + 1] = locations[i][1];
    }
  }

  private edge(i: number, j: number): number {
    const { xy, order } = this;
    const a = 2 * order[i], b = 2 * order[j];
    const dx = xy[a] - xy[b], dy = xy[a + 1] - xy[b + 1];
    return Math.sqrt(dx * dx + dy * dy);
  }

  distance(): number {
    const last = this.order.length - 1;
    let total = this.edge(last, 0);
    for (let i = 0; i < last; i++) total += this.edge(i, i + 1);
    return total;
  }

  // All positions are ordered (a <= b). Reversing [a, b] preserves the
  // distances inside it because Euclidean edges are symmetric.
  reverseDelta(a: number, b: number): number {
    const last = this.order.length - 1;
    if (a === b || (a === 0 && b === last)) return 0;
    const left = a === 0 ? last : a - 1;
    const right = b === last ? 0 : b + 1;
    return (this.edge(left, b) + this.edge(a, right))
      - (this.edge(left, a) + this.edge(b, right));
  }

  // Exchange two disjoint, equally long blocks, retaining their orientations.
  // Only the two gaps between blocks can change. An empty gap contributes
  // one connecting edge instead of two, including across the closing edge.
  swapDelta(a: number, b: number, size: number): number {
    if (a === b) return 0;
    const last = this.order.length - 1;
    const endA = a + size - 1, endB = b + size - 1;
    const left = a === 0 ? last : a - 1;
    const right = endB === last ? 0 : endB + 1;
    const outer = left === endB
      ? this.edge(endA, b) - this.edge(endB, a)
      : (this.edge(left, b) + this.edge(endA, right))
        - (this.edge(left, a) + this.edge(endB, right));
    const inner = endA + 1 === b
      ? this.edge(endB, a) - this.edge(endA, b)
      : (this.edge(endB, endA + 1) + this.edge(b - 1, a))
        - (this.edge(endA, endA + 1) + this.edge(b - 1, b));
    return outer + inner;
  }

  reverse(a: number, b: number): void {
    const { order } = this;
    // Bun's native reverse wins on long spans. Avoid creating a view for
    // short ones, especially the two-city Reverse mode.
    if (b - a >= 160) {
      order.subarray(a, b + 1).reverse();
      return;
    }
    while (a < b) {
      const temp = order[a];
      order[a++] = order[b];
      order[b--] = temp;
    }
  }

  swap(a: number, b: number, size: number): void {
    const { order } = this;
    for (let i = 0; i < size; i++) {
      const temp = order[a + i];
      order[a + i] = order[b + i];
      order[b + i] = temp;
    }
  }
}
