// Pure helpers for Hevy routine write-back (PUT /v1/routines/{id}).
// The update endpoint replaces the whole routine and only accepts
// { routine: { title, notes, exercises } } — read-only fields from a GET
// (id, folder_id, created_at, updated_at, exercise index/title, set index)
// must be stripped, supersets_id (response) becomes superset_id (request),
// and a null rep_range must be dropped. Everything else is preserved as-is
// so a write-back never silently wipes notes, supersets or rest times.

const SET_FIELDS = [
  'type', 'weight_kg', 'reps', 'duration_seconds', 'distance_meters',
  'custom_metric',
];

export function normalizeSet(set) {
  const out = {};
  for (const field of SET_FIELDS) {
    if (set[field] !== undefined) out[field] = set[field];
  }
  if (set.rep_range && typeof set.rep_range === 'object') {
    const range = {};
    if (set.rep_range.start != null) range.start = set.rep_range.start;
    if (set.rep_range.end != null) range.end = set.rep_range.end;
    if (Object.keys(range).length > 0) out.rep_range = range;
  }
  if (!out.type) out.type = 'normal';
  return out;
}

export function normalizeExercise(exercise) {
  const out = { exercise_template_id: exercise.exercise_template_id };
  const supersetId = exercise.superset_id ?? exercise.supersets_id ?? null;
  out.superset_id = supersetId;
  if (exercise.rest_seconds !== undefined) out.rest_seconds = exercise.rest_seconds;
  if (exercise.notes !== undefined && exercise.notes !== null) out.notes = exercise.notes;
  out.sets = (exercise.sets ?? []).map(normalizeSet);
  return out;
}

export function normalizeRoutineForUpdate(routine) {
  const out = { title: routine.title };
  if (routine.notes !== undefined && routine.notes !== null) out.notes = routine.notes;
  out.exercises = (routine.exercises ?? []).map(normalizeExercise);
  return out;
}

export function roundToHalfKg(weightKg) {
  return Math.round(weightKg * 2) / 2;
}

// Back-off set: 85% of the exercise's top working weight (warmups excluded
// when working sets exist), rounded to 0.5 kg. Reps follow the last set,
// then its rep_range start, then 8.
export function buildBackoffSet(exercise) {
  const sets = exercise.sets ?? [];
  const working = sets.filter((s) => s.type !== 'warmup');
  const pool = working.length > 0 ? working : sets;
  const weights = pool.map((s) => s.weight_kg).filter((w) => typeof w === 'number' && w > 0);
  if (weights.length === 0) {
    throw new Error('exercise has no weighted sets to base a back-off set on');
  }
  const topWeightKg = Math.max(...weights);
  const last = sets.at(-1) ?? {};
  const reps = last.reps ?? last.rep_range?.start ?? 8;
  return {
    set: { type: 'normal', weight_kg: roundToHalfKg(topWeightKg * 0.85), reps },
    topWeightKg,
  };
}

export function findRoutineWithExercise(routines, exerciseTemplateId) {
  return (routines ?? []).find((r) =>
    (r.exercises ?? []).some((e) => e.exercise_template_id === exerciseTemplateId),
  ) ?? null;
}

// Returns { payload, addedSet, topWeightKg, setsBefore, setsAfter } where
// payload is the full PUT body { routine: {...} }.
export function addBackoffSetToRoutine(routine, exerciseTemplateId) {
  const normalized = normalizeRoutineForUpdate(routine);
  if (normalized.exercises.length === 0) {
    throw new Error('routine has no exercises');
  }
  const target = normalized.exercises.find(
    (e) => e.exercise_template_id === exerciseTemplateId,
  );
  if (!target) {
    throw new Error('routine does not contain the proposed exercise');
  }
  const { set, topWeightKg } = buildBackoffSet(target);
  const setsBefore = target.sets.length;
  target.sets = [...target.sets, set];
  return {
    payload: { routine: normalized },
    addedSet: set,
    topWeightKg,
    setsBefore,
    setsAfter: target.sets.length,
  };
}

export function countExerciseSets(routine, exerciseTemplateId) {
  const exercise = (routine?.exercises ?? []).find(
    (e) => e.exercise_template_id === exerciseTemplateId,
  );
  return exercise ? (exercise.sets ?? []).length : null;
}
