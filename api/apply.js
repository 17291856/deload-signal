// POST /api/apply — approve-before-write endpoint.
// Body only identifies the proposal ({ change, exerciseTemplateId }); the
// server re-fetches workouts, recomputes signals and re-derives proposals,
// so a forged client payload cannot rewrite a routine. Only
// add-backoff-set writes; deload-week stays advice-only.
// Access token lives in the HttpOnly cookie set by /api/callback.
import { computeSignals } from '../src/analytics.js';
import { proposeAdjustments } from '../src/agent.js';
import {
  addBackoffSetToRoutine, countExerciseSets, findRoutineWithExercise,
} from '../src/routine-writeback.js';

const BASE = 'https://api.hevyapp.com';

function cookiesOf(req) {
  return Object.fromEntries(
    (req.headers.cookie ?? '').split(';').map((c) => {
      const i = c.indexOf('=');
      return i < 0 ? [c.trim(), ''] : [c.slice(0, i).trim(), decodeURIComponent(c.slice(i + 1))];
    }),
  );
}

async function hevy(token, path, options = {}) {
  const res = await fetch(`${BASE}${path}`, {
    ...options,
    headers: {
      authorization: `Bearer ${token}`,
      accept: 'application/json',
      ...(options.body ? { 'content-type': 'application/json' } : {}),
    },
  });
  const data = await res.json().catch(() => null);
  return { ok: res.ok, status: res.status, data };
}

function unwrapRoutine(data) {
  return data?.routine ?? data ?? null;
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'POST only' });
    return;
  }
  const token = cookiesOf(req).hevy_token;
  if (!token) {
    res.status(401).json({ error: 'not connected — reconnect Hevy and try again' });
    return;
  }
  let body = req.body ?? {};
  if (typeof body === 'string') {
    try { body = JSON.parse(body); } catch { body = {}; }
  }
  const change = body.change ?? body.kind;
  const exerciseTemplateId = body.exerciseTemplateId;
  if (change === 'deload-week') {
    res.status(422).json({
      error: 'deload-week is advice only and is not written back automatically',
    });
    return;
  }
  if (change !== 'add-backoff-set' || !exerciseTemplateId) {
    res.status(400).json({ error: 'expected { change: "add-backoff-set", exerciseTemplateId }' });
    return;
  }

  // Re-derive the proposal server-side; refuse if it no longer holds.
  const workouts = [];
  for (let page = 1; page <= 20; page += 1) {
    const r = await hevy(token, `/v1/workouts?page=${page}&pageSize=10`);
    if (!r.ok) {
      res.status(r.status === 401 ? 401 : 502).json({
        error: r.status === 401
          ? 'Hevy session expired — reconnect and try again'
          : `hevy api ${r.status} while loading workouts`,
      });
      return;
    }
    const batch = r.data?.workouts ?? [];
    workouts.push(...batch);
    if (batch.length < 10) break;
  }
  const proposals = proposeAdjustments(computeSignals(workouts));
  const stillValid = proposals.some(
    (p) => p.change === 'add-backoff-set' && p.exerciseTemplateId === exerciseTemplateId,
  );
  if (!stillValid) {
    res.status(409).json({
      error: 'this proposal no longer matches your recent training — nothing was written',
    });
    return;
  }

  // Find the first routine containing the exercise.
  const routines = [];
  for (let page = 1; page <= 20; page += 1) {
    const r = await hevy(token, `/v1/routines?page=${page}&pageSize=10`);
    if (!r.ok) {
      res.status(502).json({ error: `hevy api ${r.status} while loading routines` });
      return;
    }
    const batch = r.data?.routines ?? [];
    routines.push(...batch);
    if (batch.length < 10) break;
  }
  const listed = findRoutineWithExercise(routines, exerciseTemplateId);
  if (!listed) {
    res.status(404).json({
      error: 'no routine in your Hevy account contains this exercise — nothing was written',
    });
    return;
  }

  // GET the full routine, add one back-off set, PUT the whole thing back.
  const got = await hevy(token, `/v1/routines/${encodeURIComponent(listed.id)}`);
  const routine = got.ok ? unwrapRoutine(got.data) : null;
  if (!routine) {
    res.status(502).json({ error: `hevy api ${got.status} while loading the routine` });
    return;
  }
  let built;
  try {
    built = addBackoffSetToRoutine(routine, exerciseTemplateId);
  } catch (err) {
    res.status(422).json({ error: `${err.message} — nothing was written` });
    return;
  }
  const put = await hevy(token, `/v1/routines/${encodeURIComponent(listed.id)}`, {
    method: 'PUT',
    body: JSON.stringify(built.payload),
  });
  if (!put.ok) {
    res.status(put.status === 429 ? 429 : 502).json({
      error: put.status === 429
        ? 'Hevy rate limit hit — wait a minute and approve again; nothing was written'
        : `hevy api ${put.status} on routine update — nothing was written`,
    });
    return;
  }

  // Verify by re-reading: the exercise must have exactly one more set.
  const check = await hevy(token, `/v1/routines/${encodeURIComponent(listed.id)}`);
  const after = check.ok ? unwrapRoutine(check.data) : null;
  const setsAfter = after ? countExerciseSets(after, exerciseTemplateId) : null;
  if (setsAfter !== built.setsAfter) {
    res.status(502).json({
      error: 'write sent but verification did not confirm the new set — check the routine in Hevy',
      routineTitle: routine.title ?? listed.title ?? null,
    });
    return;
  }
  res.status(200).json({
    ok: true,
    routineTitle: routine.title ?? listed.title ?? null,
    addedSet: built.addedSet,
    topWeightKg: built.topWeightKg,
    setsBefore: built.setsBefore,
    setsAfter,
  });
}
