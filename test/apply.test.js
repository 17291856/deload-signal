import { test } from 'node:test';
import assert from 'node:assert/strict';
import handler from '../api/apply.js';
import { mockWorkouts } from '../src/mock-data.js';

function mockRes() {
  return {
    statusCode: null,
    body: null,
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; },
  };
}

const routineBefore = {
  id: 'r1', title: 'Push Day', folder_id: 1, notes: 'n',
  exercises: [{
    index: 0, title: 'Bench Press', exercise_template_id: 'bench',
    supersets_id: null, rest_seconds: 120,
    sets: [{ index: 0, type: 'normal', weight_kg: 100, reps: 5, rep_range: null }],
  }],
};

test('apply recomputes, PUTs wrapped payload, verifies set count +1', async () => {
  const calls = [];
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (url, options = {}) => {
    calls.push({ url: String(url), method: options.method ?? 'GET', body: options.body });
    const json = (data) => ({ ok: true, status: 200, json: async () => data });
    if (String(url).includes('/v1/workouts')) return json({ workouts: mockWorkouts() });
    if (String(url).includes('/v1/routines?')) return json({ routines: [routineBefore] });
    if (options.method === 'PUT') return json({ routine: routineBefore });
    // GET single routine: before PUT returns 1 set, after returns 2.
    const putDone = calls.some((c) => c.method === 'PUT');
    const routine = structuredClone(routineBefore);
    if (putDone) routine.exercises[0].sets.push({ index: 1, type: 'normal', weight_kg: 85, reps: 5 });
    return json({ routine });
  };
  try {
    const res = mockRes();
    await handler({
      method: 'POST',
      headers: { cookie: 'hevy_token=test-token' },
      body: { change: 'add-backoff-set', exerciseTemplateId: 'bench' },
    }, res);
    assert.equal(res.statusCode, 200);
    assert.equal(res.body.ok, true);
    assert.equal(res.body.routineTitle, 'Push Day');
    assert.deepEqual(res.body.addedSet, { type: 'normal', weight_kg: 85, reps: 5 });
    assert.equal(res.body.setsBefore, 1);
    assert.equal(res.body.setsAfter, 2);
    const put = calls.find((c) => c.method === 'PUT');
    const payload = JSON.parse(put.body);
    assert.equal(payload.routine.folder_id, undefined);
    assert.equal(payload.routine.exercises[0].sets.length, 2);
    assert.equal(payload.routine.exercises[0].superset_id, null);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('apply refuses deload-week writes and unauthenticated calls', async () => {
  const res1 = mockRes();
  await handler({
    method: 'POST', headers: { cookie: 'hevy_token=x' },
    body: { change: 'deload-week', exerciseTemplateId: null },
  }, res1);
  assert.equal(res1.statusCode, 422);
  const res2 = mockRes();
  await handler({ method: 'POST', headers: {}, body: {} }, res2);
  assert.equal(res2.statusCode, 401);
});
