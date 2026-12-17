import assert from "node:assert/strict";
import test from "node:test";
import { deadlineFromStart } from "../src/lib/pmq/mock-domain.ts";
import { expireBreakIfNeeded } from "../src/lib/pmq/mock-terminate.ts";

const MINUTE = 60_000;

function questionIds() {
  return Array.from({ length: 40 }, (_, index) => `q${index}`);
}

function config(partMinutes = 75) {
  return {
    total_marks: 90,
    pass_mark: 54,
    pass_percentage: 60,
    time_allowed_minutes: 150,
    part_duration_minutes: partMinutes,
    break_after_question: 20,
    break_duration_minutes: 30,
    question_ids: questionIds(),
  };
}

/**
 * Minimal Supabase stub. Selects resolve empty. Updates echo their payload
 * so expireBreakIfNeeded can read the row it just wrote.
 */
function fakeSupabase() {
  const updates = [];
  const client = {
    from(table) {
      const builder = {
        _update: null,
        select() {
          return builder;
        },
        update(payload) {
          builder._update = payload;
          updates.push({ table, payload });
          return builder;
        },
        eq() {
          return builder;
        },
        in() {
          return builder;
        },
        is() {
          return builder;
        },
        maybeSingle() {
          return Promise.resolve({
            data: builder._update ? { ...builder._update } : null,
            error: null,
          });
        },
        then(resolve, reject) {
          return Promise.resolve({ data: [], error: null }).then(resolve, reject);
        },
      };
      return builder;
    },
  };
  return { client, updates };
}

function breakSession({
  now,
  startedMinutesAgo,
  breakEndedMinutesAgo,
  partMinutes,
  withQuestions = true,
}) {
  const snapshot = config(partMinutes);
  if (!withQuestions) snapshot.question_ids = [];
  return {
    id: "sess-1",
    status: "break",
    started_at: new Date(now - startedMinutesAgo * MINUTE).toISOString(),
    break_ends_at: new Date(now - breakEndedMinutesAgo * MINUTE).toISOString(),
    current_part: 1,
    part_1_submitted_at: new Date(
      now - (breakEndedMinutesAgo + 30) * MINUTE,
    ).toISOString(),
    part_2_submitted_at: null,
    part_2_started_at: null,
    part_2_deadline_at: null,
    config_snapshot: snapshot,
  };
}

test("a break that is still open is left on the break", async () => {
  const { client, updates } = fakeSupabase();
  const now = Date.now();
  const session = breakSession({
    now,
    startedMinutesAgo: 80,
    breakEndedMinutesAgo: -10,
    partMinutes: 75,
  });

  const result = await expireBreakIfNeeded(client, "user-1", "pmq", session);

  assert.equal(result.status, "break");
  assert.equal(updates.length, 0);
});

test("a lapsed break starts Part 2 from break_ends_at", async () => {
  const { client, updates } = fakeSupabase();
  const now = Date.now();
  const session = breakSession({
    now,
    startedMinutesAgo: 110,
    breakEndedMinutesAgo: 5,
    partMinutes: 75,
  });

  const result = await expireBreakIfNeeded(client, "user-1", "pmq", session);

  assert.equal(updates.length, 1);
  assert.equal(updates[0].table, "exam_sessions");
  assert.equal(updates[0].payload.status, "active");
  assert.equal(updates[0].payload.current_part, 2);
  assert.equal(updates[0].payload.part_2_started_at, session.break_ends_at);
  assert.equal(
    updates[0].payload.part_2_deadline_at,
    deadlineFromStart(session.break_ends_at, 75),
  );
  assert.equal(updates[0].payload.deadline_at, updates[0].payload.part_2_deadline_at);
  assert.equal(updates[0].payload.current_question_id, "q20");
  assert.equal(result.status, "active");
  assert.equal(result.current_part, 2);
  assert.equal(result.part_2_started_at, session.break_ends_at);
  assert.equal(result.part_2_deadline_at, deadlineFromStart(session.break_ends_at, 75));
  assert.ok(new Date(result.part_2_deadline_at).getTime() > now);
});

test("part length comes from the sitting snapshot", async () => {
  const { client, updates } = fakeSupabase();
  const now = Date.now();
  const session = breakSession({
    now,
    startedMinutesAgo: 50,
    breakEndedMinutesAgo: 2,
    partMinutes: 40,
  });

  await expireBreakIfNeeded(client, "user-1", "pmq", session);

  assert.equal(
    updates[0].payload.part_2_deadline_at,
    deadlineFromStart(session.break_ends_at, 40),
  );
});

test("the 180-minute budget still expires the sitting", async () => {
  const { client, updates } = fakeSupabase();
  const now = Date.now();
  const session = breakSession({
    now,
    startedMinutesAgo: 181,
    breakEndedMinutesAgo: 10,
    partMinutes: 75,
    withQuestions: false,
  });

  const result = await expireBreakIfNeeded(client, "user-1", "pmq", session);

  assert.equal(updates.length, 1);
  assert.equal(updates[0].payload.status, "expired");
  assert.equal(updates[0].payload.current_part, undefined);
  assert.equal(updates[0].payload.part_2_started_at, undefined);
  assert.equal(result.status, "expired");
  assert.equal(result.justExpired, true);
});

test("a lapsed break whose Part 2 window has also ended is expired", async () => {
  const { client, updates } = fakeSupabase();
  const now = Date.now();
  // Started 170 minutes ago, so the 180-minute budget has not elapsed.
  // Break ended 80 minutes ago, so a 75-minute Part 2 is already over.
  const session = breakSession({
    now,
    startedMinutesAgo: 170,
    breakEndedMinutesAgo: 80,
    partMinutes: 75,
    withQuestions: false,
  });

  const result = await expireBreakIfNeeded(client, "user-1", "pmq", session);

  assert.equal(updates.length, 2);
  assert.equal(updates[0].payload.status, "active");
  assert.equal(updates[0].payload.current_part, 2);
  assert.equal(updates[0].payload.part_2_started_at, session.break_ends_at);
  assert.equal(
    updates[0].payload.part_2_deadline_at,
    deadlineFromStart(session.break_ends_at, 75),
  );
  assert.ok(new Date(updates[0].payload.part_2_deadline_at).getTime() <= now);
  assert.equal(updates[1].payload.status, "expired");
  assert.equal(result.status, "expired");
  assert.equal(result.part_2_started_at, session.break_ends_at);
  assert.equal(result.justExpired, true);
});
