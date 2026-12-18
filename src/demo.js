import { computeSignals } from './analytics.js';
import { buildBrief, proposeAdjustments } from './agent.js';
import { mockWorkouts } from './mock-data.js';

const names = {
  bench: 'Bench Press', squat: 'Squat', deadlift: 'Deadlift',
  row: 'Barbell Row', ohp: 'Overhead Press', curl: 'Bicep Curl',
};

const signals = computeSignals(mockWorkouts());
console.log('Signals:', JSON.stringify(signals, null, 2));
console.log('\nBrief:');
for (const item of buildBrief(signals, names)) {
  console.log(`- [${item.kind}] ${item.title}\n  ${item.evidence}\n  → ${item.action}`);
}
console.log('\nProposals (need user approval):');
for (const p of proposeAdjustments(signals)) {
  console.log(`- ${p.change}: ${p.detail} (${p.reason})`);
}
