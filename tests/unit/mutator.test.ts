import { expect, test } from "bun:test";
import { Tour } from "../../src/server/mutator";

// Nonuniform coordinates and a nonidentity permutation catch confusion
// between indices in the tour and indices in the dataset.
const locations = [[1, 2], [4, 8], [-3, 7], [13, 3], [7, -4], [5, 9], [9, 6], [0, 0]];
const order = [4, 6, 0, 7, 1, 5, 2, 3];

function length(path: number[]) {
  return path.reduce((sum, city, i) => {
    const [x, y] = locations[city];
    const [u, v] = locations[path[(i + 1) % path.length]];
    return sum + Math.hypot(x - u, y - v);
  }, 0);
}

test("reversal deltas match full rescoring for every interval, including the closing edge", () => {
  const tour = new Tour(locations, Int32Array.from(order));
  for (let a = 0; a < order.length; a++) {
    for (let b = a; b < order.length; b++) {
      const expected = [...order.slice(0, a), ...order.slice(a, b + 1).reverse(), ...order.slice(b + 1)];
      const delta = tour.reverseDelta(a, b);
      expect(delta).toBeCloseTo(length(expected) - length(order), 10);
      tour.reverse(a, b);
      expect(Array.from(tour.order)).toEqual(expected);
      tour.reverse(a, b);
      expect(Array.from(tour.order)).toEqual(order);
    }
  }
});

test("swap deltas cover single cities, adjacent and separated blocks and wraparound", () => {
  const tour = new Tour(locations, Int32Array.from(order));
  expect(tour.swapDelta(2, 2, 1)).toBe(0);
  for (let size = 1; size <= order.length / 2; size++) {
    for (let a = 0; a + 2 * size <= order.length; a++) {
      for (let b = a + size; b + size <= order.length; b++) {
        const expected = [
          ...order.slice(0, a), ...order.slice(b, b + size), ...order.slice(a + size, b),
          ...order.slice(a, a + size), ...order.slice(b + size),
        ];
        const delta = tour.swapDelta(a, b, size);
        expect(delta).toBeCloseTo(length(expected) - length(order), 10);
        tour.swap(a, b, size);
        expect(Array.from(tour.order)).toEqual(expected);
        tour.swap(a, b, size);
        expect(Array.from(tour.order)).toEqual(order);
      }
    }
  }
});

test("long reversals change only the inclusive interval", () => {
  const points = Array.from({ length: 442 }, (_, i) => [i, i % 7]);
  const tour = new Tour(points, Int32Array.from(points.keys()));
  tour.reverse(1, 440);
  expect(Array.from(tour.order)).toEqual([0, ...Array.from({ length: 440 }, (_, i) => 440 - i), 441]);
});
