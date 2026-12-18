import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  workoutTonnageKg, estimated1RM, weeklyTonnage, acwr, computeSignals,
} from '../src/analytics.js';
import { buildBrief, proposeAdjustments } from '../src/agent.js';
import { mockWorkouts } from '../src/mock-data.js';

const now = Date.parse('2026-12-18T12:00:00Z');

test('tonnage ignores warmup sets', () => {
  const w = { exercises: [{ exercise_template_id: 'bench', sets: [
    { type: 'warmup', weight_kg: 40, reps: 10 },
    { type: 'normal', weight_kg: 80, reps: 5 },
  ] }] };
  assert.equal(workoutTonnageKg(w), 400);
});

test('epley e1RM', () => {
  assert.equal(estimated1RM(100, 1), 100);
  assert.ok(Math.abs(estimated1RM(80, 5) - 93.33) < 0.01);
});

test('weekly buckets and acwr', () => {
  const workouts = mockWorkouts(now);
  const buckets = weeklyTonnage(workouts, now);
  assert.equal(buckets.length, 4);
  assert.ok(buckets.every((v) => v > 0));
  assert.ok(acwr(workouts, now) > 1);
});

test('mock data surfaces stagnation + neglected signals', () => {
  const signals = computeSignals(mockWorkouts(now), now);
  const bench = signals.stagnation.find((s) => s.exerciseTemplateId === 'bench');
  assert.ok(bench?.stagnant);
  assert.ok(signals.neglected.some((n) => n.exerciseTemplateId === 'deadlift'));
  const brief = buildBrief(signals, { bench: 'Bench Press', deadlift: 'Deadlift' });
  assert.ok(brief.some((b) => b.kind === 'stagnation'));
  assert.ok(proposeAdjustments(signals).every((p) => p.requiresApproval));
});
