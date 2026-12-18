// Deload Signal analytics core — pure functions over Hevy workout objects.
// Workout shape (Hevy API): { id, title, start_time, end_time,
//   exercises: [{ exercise_template_id, title, sets:
//     [{ type, weight_kg, reps, rpe }] }] }

export function setVolumeKg(set) {
  if (!set || set.type === 'warmup') return 0;
  const w = set.weight_kg ?? 0;
  const r = set.reps ?? 0;
  return w * r;
}

export function workoutTonnageKg(workout) {
  let total = 0;
  for (const ex of workout.exercises ?? []) {
    for (const set of ex.sets ?? []) total += setVolumeKg(set);
  }
  return total;
}

export function estimated1RM(weightKg, reps) {
  if (!weightKg || !reps) return 0;
  if (reps === 1) return weightKg;
  return weightKg * (1 + reps / 30); // Epley
}

export function bestE1RM(workout, exerciseTemplateId) {
  let best = 0;
  for (const ex of workout.exercises ?? []) {
    if (ex.exercise_template_id !== exerciseTemplateId) continue;
    for (const set of ex.sets ?? []) {
      if (set.type === 'warmup') continue;
      best = Math.max(best, estimated1RM(set.weight_kg, set.reps));
    }
  }
  return best;
}

// Weekly tonnage buckets, oldest first. weeks = number of 7-day buckets
// ending at `now`.
export function weeklyTonnage(workouts, now = Date.now(), weeks = 4) {
  const buckets = new Array(weeks).fill(0);
  const weekMs = 7 * 24 * 3600 * 1000;
  for (const w of workouts) {
    const t = Date.parse(w.start_time);
    if (Number.isNaN(t)) continue;
    const age = now - t;
    if (age < 0 || age >= weeks * weekMs) continue;
    const idx = weeks - 1 - Math.floor(age / weekMs);
    buckets[idx] += workoutTonnageKg(w);
  }
  return buckets;
}

// Acute:chronic workload ratio — last week vs mean of prior 3 weeks.
export function acwr(workouts, now = Date.now()) {
  const [w0, w1, w2, acute] = weeklyTonnage(workouts, now, 4);
  const chronic = (w0 + w1 + w2) / 3;
  if (chronic <= 0) return null;
  return acute / chronic;
}

// Stagnation: best e1RM in the most recent `recentDays` has not beaten the
// best e1RM from the preceding `baselineDays` by more than `thresholdPct`.
export function stagnation(workouts, exerciseTemplateId, now = Date.now(),
  recentDays = 21, baselineDays = 42, thresholdPct = 0.01) {
  const dayMs = 24 * 3600 * 1000;
  let recentBest = 0;
  let baselineBest = 0;
  let sessions = 0;
  for (const w of workouts) {
    const t = Date.parse(w.start_time);
    if (Number.isNaN(t)) continue;
    const e = bestE1RM(w, exerciseTemplateId);
    if (e <= 0) continue;
    sessions += 1;
    const ageDays = (now - t) / dayMs;
    if (ageDays <= recentDays) recentBest = Math.max(recentBest, e);
    else if (ageDays <= recentDays + baselineDays) {
      baselineBest = Math.max(baselineBest, e);
    }
  }
  if (recentBest <= 0 || baselineBest <= 0) return null;
  return {
    exerciseTemplateId,
    recentBest,
    baselineBest,
    changePct: (recentBest - baselineBest) / baselineBest,
    stagnant: recentBest <= baselineBest * (1 + thresholdPct),
    sessions,
  };
}

// Days since each exercise template was last trained.
export function daysSinceTrained(workouts, now = Date.now()) {
  const last = new Map();
  for (const w of workouts) {
    const t = Date.parse(w.start_time);
    if (Number.isNaN(t)) continue;
    for (const ex of w.exercises ?? []) {
      const prev = last.get(ex.exercise_template_id) ?? 0;
      if (t > prev) last.set(ex.exercise_template_id, t);
    }
  }
  const dayMs = 24 * 3600 * 1000;
  return [...last.entries()].map(([exerciseTemplateId, t]) => ({
    exerciseTemplateId,
    days: Math.floor((now - t) / dayMs),
  })).sort((a, b) => b.days - a.days);
}

export function computeSignals(workouts, now = Date.now()) {
  const exerciseIds = [...new Set(
    workouts.flatMap((w) => (w.exercises ?? []).map((e) => e.exercise_template_id)),
  )];
  return {
    weeklyTonnageKg: weeklyTonnage(workouts, now),
    acwr: acwr(workouts, now),
    stagnation: exerciseIds
      .map((id) => stagnation(workouts, id, now))
      .filter(Boolean),
    neglected: daysSinceTrained(workouts, now).filter((d) => d.days >= 10),
  };
}
