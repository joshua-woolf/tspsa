import { VOID } from "./types";

// ── Primitive operations ───────────────────────────────────────────────────────

function swapNodes(tour: Int32Array, a: number, b: number): void {
  const tmp = tour[a];
  tour[a] = tour[b];
  tour[b] = tmp;
}

function swapSegments(tour: Int32Array, start1: number, start2: number, length: number): void {
  for (let i = 0; i < length; i++) {
    swapNodes(tour, start1 + i, start2 + i);
  }
}

function reverseSegment(tour: Int32Array, lo: number, hi: number): void {
  let left  = Math.min(lo, hi);
  let right = Math.max(lo, hi);
  while (left < right) {
    swapNodes(tour, left++, right--);
  }
}

// ── Public API ─────────────────────────────────────────────────────────────────

const SWAP    = 0;
const REVERSE = 1;

/**
 * Applies a swap or reverse mutation to `tour` in-place.
 * Calling this twice with the same indices undoes the mutation.
 *
 * mode=SWAP:    single-node swap (idx3/idx4 = VOID) or segment swap
 * mode=REVERSE: reverse the segment between idx1 and idx2
 */
export function mutate(
  mode: number,
  tour: Int32Array,
  idx1: number,
  idx2: number,
  idx3: number,
  idx4: number,
): void {
  if (mode === SWAP) {
    const isSegmentSwap = idx3 !== VOID && idx4 !== VOID;
    isSegmentSwap
      ? swapSegments(tour, idx1, idx3, idx2 - idx1)
      : swapNodes(tour, idx1, idx2);
  } else if (mode === REVERSE) {
    reverseSegment(tour, idx1, idx2);
  }
}
