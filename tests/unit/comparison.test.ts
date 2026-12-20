import { expect, test } from "bun:test";
import { valueAt } from "../../src/client/lib/comparison";

test("compares runs at the same iteration with uneven sampling and early stops", () => {
  const log = [
    { iteration: 0, fitness: 190, temperature: 100, time: 0 },
    { iteration: 20, fitness: 130, temperature: 80, time: 1 },
    { iteration: 22, fitness: 100, temperature: 78, time: 2 },
  ];
  expect(valueAt(log, "fitness", 0)).toBe(190);
  expect(valueAt(log, "fitness", 10)).toBe(160);
  expect(valueAt(log, "fitness", 20)).toBe(130);
  expect(valueAt(log, "fitness", 21)).toBe(115);
  expect(valueAt(log, "temperature", 21)).toBe(79);
  expect(valueAt(log, "temperature", 22)).toBe(78);
  expect(valueAt(log, "fitness", 23)).toBeUndefined();
});
