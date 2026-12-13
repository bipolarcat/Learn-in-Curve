import assert from "node:assert/strict";
import test from "node:test";
import {
  firstMissingStageIndex,
  stageDoneFlagsFromProgress,
} from "../src/lib/v4/stage-signals.ts";

test("11101 fills Lock in and leaves Drill empty", () => {
  const done = stageDoneFlagsFromProgress({
    orient_reached_at: "2026-01-01",
    learn_reached_at: "2026-01-01",
    apply_reached_at: "2026-01-01",
    quiz_completed_at: null,
    completed_at: "2026-01-02",
  });
  assert.deepEqual([...done], [true, true, true, false, true]);
  assert.equal(firstMissingStageIndex(done), 3);
});

test("first missing is Orient when nothing is set", () => {
  assert.equal(firstMissingStageIndex(stageDoneFlagsFromProgress(null)), 0);
});

test("all done opens Lock in", () => {
  const done = stageDoneFlagsFromProgress({
    orient_reached_at: "1",
    learn_reached_at: "1",
    apply_reached_at: "1",
    quiz_completed_at: "1",
    completed_at: "1",
  });
  assert.equal(firstMissingStageIndex(done), 4);
});
