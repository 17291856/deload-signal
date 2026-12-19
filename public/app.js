import { computeSignals } from './lib/analytics.js';
import { buildBrief, proposeAdjustments } from './lib/agent.js';
import { mockWorkouts } from './lib/mock-data.js';

const CLIENT_ID = '98009dfab4b5dc18eed60b425a4c7448';
const NAMES = { bench: 'Bench Press', squat: 'Squat', deadlift: 'Deadlift', row: 'Barbell Row', ohp: 'Overhead Press', curl: 'Bicep Curl' };
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

function connect() {
  const state = crypto.randomUUID();
  sessionStorage.setItem('hevy_state', state);
  const redirect = `${location.origin}/callback`;
  const q = new URLSearchParams({ client_id: CLIENT_ID, redirect_uri: redirect, state });
  location.href = `https://hevy.com/oauth/authorize?${q}`;
}
$('connectBtn').addEventListener('click', connect);
$('connectBtn2').addEventListener('click', connect);
$('demoBtn').addEventListener('click', () => render(mockWorkouts(), 'Demo data — 9 weeks of mock training.', false));

function render(workouts, statusText, connected = false) {
  const names = { ...NAMES };
  for (const w of workouts) for (const e of w.exercises ?? []) names[e.exercise_template_id] ??= e.title ?? e.exercise_template_id;
  const signals = computeSignals(workouts);
  const brief = buildBrief(signals, names);
  const proposals = proposeAdjustments(signals);
  if (statusText) $('status').textContent = statusText;

  const max = Math.max(...signals.weeklyTonnageKg, 1);
  const stalled = signals.stagnation.filter((s) => s.stagnant).length;
  $('signals').innerHTML = `
    <div class="stat"><div class="label">Weekly tonnage</div>
      <div class="value">${Math.round(signals.weeklyTonnageKg.at(-1)).toLocaleString()} kg</div>
      <div class="note">last 4 weeks: ${signals.weeklyTonnageKg.map((v) => Math.round(v).toLocaleString()).join(' → ')}</div>
      <div class="bars">${signals.weeklyTonnageKg.map((v, i) => `<i class="${i === 3 && signals.acwr > 1.3 ? 'hot' : ''}" style="height:${Math.max(8, (v / max) * 100)}%"></i>`).join('')}</div></div>
    <div class="stat"><div class="label">Load ratio (ACWR)</div>
      <div class="value">${signals.acwr ? signals.acwr.toFixed(2) : '—'}</div>
      <div class="note">${signals.acwr > 1.3 ? 'Above the 1.30 spike threshold' : 'Within the steady range'}</div></div>
    <div class="stat"><div class="label">Stalled lifts</div>
      <div class="value">${stalled}</div>
      <div class="note">${signals.stagnation.filter((s) => s.stagnant).map((s) => esc(names[s.exerciseTemplateId])).join(', ') || 'None detected'}</div></div>
    <div class="stat"><div class="label">Neglected</div>
      <div class="value">${signals.neglected.length ? `${signals.neglected[0].days}d` : '—'}</div>
      <div class="note">${signals.neglected.map((n) => `${esc(names[n.exerciseTemplateId])} · ${n.days} days`).join('<br>') || 'Nothing neglected'}</div></div>`;

  $('briefList').innerHTML = brief.map((b) => `
    <article class="card ${esc(b.kind)}"><span class="tag">${esc(b.kind)}</span>
      <h3>${esc(b.title)}</h3><div class="evidence">${esc(b.evidence)}</div>
      <div class="action">→ ${esc(b.action)}</div></article>`).join('');

  $('proposalList').innerHTML = proposals.length ? proposals.map((p, i) => `
    <article class="card proposal"><div><span class="tag">${esc(p.change)}</span>
      <h3>${esc(p.detail)}</h3><div class="evidence">${esc(p.reason)} · requires your approval</div></div>
      <div class="evidence apply-status" aria-live="polite"></div>
      <div class="acts"><button class="btn approve" data-i="${i}">Approve</button>
      <button class="btn reject" data-i="${i}">Reject</button></div></article>`).join('')
    : '<article class="card">No adjustments proposed right now.</article>';

  document.querySelectorAll('#proposalList button').forEach((btn) => btn.addEventListener('click', async () => {
    const card = btn.closest('.card');
    const proposal = proposals[Number(btn.dataset.i)];
    const note = card.querySelector('.apply-status');
    if (!btn.classList.contains('approve')) {
      card.querySelectorAll('button').forEach((b) => { b.disabled = true; });
      btn.textContent = 'Rejected';
      note.textContent = 'Rejected — nothing was written to Hevy.';
      return;
    }
    if (!connected) {
      card.querySelectorAll('button').forEach((b) => { b.disabled = true; });
      btn.textContent = 'Approved ✓';
      $('status').textContent = 'Approved in demo mode — connect Hevy to write this change back to your routine.';
      note.textContent = 'Demo approval only — nothing was written.';
      return;
    }
    if (proposal.change === 'deload-week') {
      card.querySelectorAll('button').forEach((b) => { b.disabled = true; });
      btn.textContent = 'Approved ✓';
      note.textContent = 'Deload week is advice only — adjust weights in Hevy yourself; nothing was written automatically.';
      return;
    }
    card.querySelectorAll('button').forEach((b) => { b.disabled = true; });
    btn.textContent = 'Writing…';
    note.textContent = 'Writing the approved change to your Hevy routine…';
    try {
      const res = await fetch('/api/apply', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ change: proposal.change, exerciseTemplateId: proposal.exerciseTemplateId }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? `apply failed (${res.status})`);
      btn.textContent = 'Written ✓';
      note.textContent = `Written to ${data.routineTitle ?? 'your routine'}: added ${data.addedSet.weight_kg} kg × ${data.addedSet.reps} (85% of ${data.topWeightKg} kg top weight).`;
      $('status').textContent = `Approved change written to ${data.routineTitle ?? 'your Hevy routine'} and verified.`;
    } catch (err) {
      btn.textContent = 'Approve';
      card.querySelectorAll('button').forEach((b) => { b.disabled = false; });
      note.textContent = `Not written: ${err.message}`;
      $('status').textContent = 'The approved change was not written — see the proposal card for the reason.';
    }
  }));
}

async function loadConnected() {
  const params = new URLSearchParams(location.search);
  if (params.get('connected') !== '1') return false;
  try {
    const res = await fetch('/api/brief');
    if (!res.ok) throw new Error(String(res.status));
    const data = await res.json();
    sessionStorage.setItem('hevy_connected', '1');
    render(data.workouts, `Connected as ${data.username ?? 'Hevy user'} — showing your real training signals.`, true);
    history.replaceState(null, '', location.pathname);
    return true;
  } catch {
    $('status').textContent = 'Connection finished but loading workouts failed — showing demo data.';
    return false;
  }
}

render(mockWorkouts());
loadConnected();
