// Realistic demo data so judges (and screenshots) work without history.
// Bench press stagnates, squat progresses, deadlift neglected, load spikes.

const day = 24 * 3600 * 1000;

function workout(daysAgo, title, exercises, now) {
  return {
    id: `mock-${daysAgo}-${title}`,
    title,
    start_time: new Date(now - daysAgo * day).toISOString(),
    exercises: exercises.map(([id, name, sets]) => ({
      exercise_template_id: id,
      title: name,
      sets: sets.map(([weight_kg, reps]) => ({ type: 'normal', weight_kg, reps })),
    })),
  };
}

export function mockWorkouts(now = Date.now()) {
  const out = [];
  // 9 weeks of bench (stagnant at 80kg x 5) + squat (progressing)
  for (let week = 8; week >= 0; week -= 1) {
    const squatKg = 100 + (8 - week) * 2.5;
    out.push(workout(week * 7 + 1, 'Upper A', [
      ['bench', 'Bench Press', [[80, 5], [80, 5], [77.5, 6]]],
      ['row', 'Barbell Row', [[70, 8], [70, 8]]],
    ], now));
    out.push(workout(week * 7 + 4, 'Lower A', [
      ['squat', 'Squat', [[squatKg, 5], [squatKg, 5], [squatKg - 10, 8]]],
    ], now));
  }
  // Deadlift only 5 weeks ago -> neglected
  out.push(workout(35, 'Lower B', [
    ['deadlift', 'Deadlift', [[140, 3], [140, 3]]],
  ], now));
  // Extra sessions this week -> ACWR spike
  out.push(workout(2, 'Upper B', [
    ['bench', 'Bench Press', [[80, 5], [80, 4]]],
    ['ohp', 'Overhead Press', [[50, 6], [50, 6]]],
  ], now));
  out.push(workout(0, 'Arms', [
    ['curl', 'Bicep Curl', [[20, 10], [20, 10], [20, 9]]],
  ], now));
  return out;
}
