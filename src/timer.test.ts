import * as assert from "node:assert/strict";
import { test } from "node:test";
import { formatRemaining, nextBreakMode } from "./timer.ts";

test("a long break follows every Nth completed focus session", () => {
  const breaks = [1, 2, 3, 4, 5, 8].map((completed) => nextBreakMode(completed, 4));
  assert.deepEqual(breaks, ["short", "short", "short", "long", "short", "long"]);
});

test("remaining time shows as MM:SS, rounded up to the next second", () => {
  assert.equal(formatRemaining(25 * 60_000), "25:00");
  assert.equal(formatRemaining(61_001), "01:02");
  assert.equal(formatRemaining(999), "00:01");
  assert.equal(formatRemaining(0), "00:00");
});
