// Agent brief generation: every claim cites the signal numbers behind it.
// Template-based by default (deterministic, no user data leaves the app);
// an LLM polish pass can be layered on later behind a flag.

export function buildBrief(signals, exerciseNames = {}) {
  const lines = [];
  const name = (id) => exerciseNames[id] ?? id;

  if (signals.acwr !== null && signals.acwr > 1.3) {
    lines.push({
      kind: 'overload',
      title: 'Load spike this week',
      evidence: `Acute:chronic workload ratio ${signals.acwr.toFixed(2)} (weekly tonnage ${signals.weeklyTonnageKg.map((v) => Math.round(v)).join(' → ')} kg)`,
      action: 'Consider a deload or trimming one accessory session next week.',
    });
  }

  for (const s of signals.stagnation.filter((x) => x.stagnant)) {
    lines.push({
      kind: 'stagnation',
      title: `${name(s.exerciseTemplateId)} has stalled`,
      evidence: `Best estimated 1RM ${s.recentBest.toFixed(1)} kg in the last 3 weeks vs ${s.baselineBest.toFixed(1)} kg before (${(s.changePct * 100).toFixed(1)}%)`,
      action: 'Try a variation, add a back-off set, or reset 10% and rebuild.',
    });
  }

  for (const s of signals.stagnation.filter((x) => !x.stagnant && x.changePct > 0.03)) {
    lines.push({
      kind: 'progress',
      title: `${name(s.exerciseTemplateId)} is moving`,
      evidence: `Estimated 1RM up ${(s.changePct * 100).toFixed(1)}% to ${s.recentBest.toFixed(1)} kg`,
      action: 'Keep the current progression; add weight only when top sets hit RPE ≤ 8.',
    });
  }

  for (const n of signals.neglected) {
    lines.push({
      kind: 'neglected',
      title: `${name(n.exerciseTemplateId)} not trained in ${n.days} days`,
      evidence: `Last session ${n.days} days ago`,
      action: 'Schedule it this week or consciously rotate it out.',
    });
  }

  if (lines.length === 0) {
    lines.push({
      kind: 'steady',
      title: 'Training looks steady',
      evidence: 'No overload, stagnation or neglected-lift signals',
      action: 'Keep going; re-check after the next block.',
    });
  }
  return lines;
}

// Proposed routine changes are diffs the user approves before any write.
// This function only builds the proposal; applying it is a separate,
// user-triggered PUT /v1/routines/{routineId} (modify-routine scope).
export function proposeAdjustments(signals) {
  const proposals = [];
  for (const s of signals.stagnation.filter((x) => x.stagnant)) {
    proposals.push({
      exerciseTemplateId: s.exerciseTemplateId,
      change: 'add-backoff-set',
      detail: 'Add one back-off set at 85% of top weight',
      reason: `e1RM flat at ${s.recentBest.toFixed(1)} kg for 3+ weeks`,
      requiresApproval: true,
    });
  }
  if (signals.acwr !== null && signals.acwr > 1.5) {
    proposals.push({
      exerciseTemplateId: null,
      change: 'deload-week',
      detail: 'Cut all working weights to 60% for one week',
      reason: `ACWR ${signals.acwr.toFixed(2)}`,
      requiresApproval: true,
    });
  }
  return proposals;
}
