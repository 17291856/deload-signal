import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  addBackoffSetToRoutine, buildBackoffSet, countExerciseSets,
  findRoutineWithExercise, normalizeRoutineForUpdate, roundToHalfKg,
} from '../src/routine-writeback.js';

const routine = {
  id: 'r1',
  title: 'Push Day',
  folder_id: 42,
  notes: 'keep elbows tucked',
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-02T00:00:00Z',
  exercises: [
    {
      index: 0,
      title: 'Bench Press',
      exercise_template_id: 'bench',
      supersets_id: 1,
      rest_seconds: 120,
      notes: 'pause on chest',
      sets: [
        { index: 0, type: 'warmup', weight_kg: 40, reps: 10, rep_range: null },
        { index: 1, type: 'normal', weight_kg: 100, reps: 5, rpe: 8, rep_range: null },
        { index: 2, type: 'normal', weight_kg: 97.5, reps: 6, rep_range: { start: 5, end: 8 } },
      ],
    },
    {
      index: 1,
      title: 'Cable Fly',
      exercise_template_id: 'fly',
      supersets_id: 1,
      rest_seconds: 60,
      notes: '',
      sets: [{ index: 0, type: 'normal', weight_kg: 20, reps: 12 }],
    },
  ],
};

test('normalization strips read-only fields and renames supersets_id', () => {
  const out = normalizeRoutineForUpdate(routine);
  assert.equal(out.id, undefined);
  assert.equal(out.folder_id, undefined);
  assert.equal(out.created_at, undefined);
  assert.equal(out.updated_at, undefined);
  const bench = out.exercises[0];
  assert.equal(bench.index, undefined);
  assert.equal(bench.title, undefined);
  assert.equal(bench.supersets_id, undefined);
  assert.equal(bench.superset_id, 1);
  assert.equal(bench.sets[0].index, undefined);
  assert.equal(bench.sets[1].rpe, undefined);
  assert.equal('rep_range' in bench.sets[0], false);
});

test('normalization preserves title, notes, rest, superset and set fields', () => {
  const out = normalizeRoutineForUpdate(routine);
  assert.equal(out.title, 'Push Day');
  assert.equal(out.notes, 'keep elbows tucked');
  assert.equal(out.exercises[0].rest_seconds, 120);
  assert.equal(out.exercises[0].notes, 'pause on chest');
  assert.equal(out.exercises[1].superset_id, 1);
  assert.deepEqual(out.exercises[0].sets[2].rep_range, { start: 5, end: 8 });
  assert.equal(out.exercises[0].sets[1].weight_kg, 100);
  assert.equal(out.exercises.length, 2);
});

test('back-off set is 85% of top working weight rounded to 0.5 kg', () => {
  assert.equal(roundToHalfKg(85), 85);
  assert.equal(roundToHalfKg(82.875), 83);
  const { set, topWeightKg } = buildBackoffSet(routine.exercises[0]);
  assert.equal(topWeightKg, 100);
  assert.deepEqual(set, { type: 'normal', weight_kg: 85, reps: 6 });
});

test('reps fallback: last reps, then rep_range start, then 8', () => {
  const base = { sets: [{ type: 'normal', weight_kg: 60, reps: null, rep_range: { start: 10, end: 12 } }] };
  assert.equal(buildBackoffSet(base).set.reps, 10);
  const bare = { sets: [{ type: 'normal', weight_kg: 60, reps: null, rep_range: null }] };
  assert.equal(buildBackoffSet(bare).set.reps, 8);
});

test('addBackoffSetToRoutine appends one set inside the routine wrapper', () => {
  const built = addBackoffSetToRoutine(routine, 'bench');
  assert.equal(built.setsBefore, 3);
  assert.equal(built.setsAfter, 4);
  assert.equal(built.payload.routine.title, 'Push Day');
  assert.equal(built.payload.routine.exercises[0].sets.length, 4);
  assert.deepEqual(built.payload.routine.exercises[0].sets.at(-1),
    { type: 'normal', weight_kg: 85, reps: 6 });
  // Untouched exercise keeps its sets; original object is not mutated.
  assert.equal(built.payload.routine.exercises[1].sets.length, 1);
  assert.equal(routine.exercises[0].sets.length, 3);
});

test('findRoutineWithExercise and countExerciseSets', () => {
  assert.equal(findRoutineWithExercise([routine], 'fly')?.id, 'r1');
  assert.equal(findRoutineWithExercise([routine], 'squat'), null);
  assert.equal(countExerciseSets(routine, 'bench'), 3);
  assert.equal(countExerciseSets(routine, 'squat'), null);
});

test('unweighted or missing exercise throws instead of writing garbage', () => {
  assert.throws(() => addBackoffSetToRoutine(routine, 'squat'), /does not contain/);
  const bodyweight = {
    title: 'BW',
    exercises: [{ exercise_template_id: 'pullup', sets: [{ type: 'normal', weight_kg: null, reps: 8 }] }],
  };
  assert.throws(() => addBackoffSetToRoutine(bodyweight, 'pullup'), /no weighted sets/);
});
