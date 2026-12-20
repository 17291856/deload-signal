# Deload Signal — Hevy Labs entry (baseline)

An AI-agent training companion for Hevy that reads your workout history,
detects stagnation and overload signals, and proposes next-session
adjustments **with visible reasoning** — nothing is written back to your
Hevy account until you approve it.

Main award category: **Best AI & Agents Project** (€1,000)
Also automatically considered for Staff Favorite (€2,500) and
Community Choice (€1,500).

## Why this direction

- Judging criteria for Best AI & Agents: "AI that goes beyond a chat with
  Hevy connected. A strong entry should be useful, show its reasoning and
  keep users in control of every change made to their accounts."
- Deload Signal is built exactly on those three points: deterministic
  analytics over real training data, an explanation for every signal, and
  an approve-before-write flow for routine changes.
- No audience needed: Community Choice is traffic-based and out of reach,
  but the judged categories and Staff Favorite are not.

## What it does

1. Connect Hevy via OAuth (scopes: read-workout, modify-routine,
   read-exercise; routine changes are only written after user approval).
2. Pull workouts + exercise history, compute per-exercise and
   per-muscle-group signals:
   - volume trend (4-week rolling tonnage and set count)
   - estimated 1RM trend and stagnation detection
   - frequency gaps (muscle groups not trained in N days)
   - acute:chronic workload ratio spike warning
3. Agent layer turns signals into a short brief: what changed, why it
   matters, what to do next session — each claim linked to the numbers.
4. Proposed routine tweaks are shown as a diff; user approves or rejects.
   Only then does the app call PUT /v1/routines/{routineId}.

## Status

Live at https://deload-signal-ivan-dc02.vercel.app — static dashboard in
`public/` (demo data renders without an account), Vercel serverless
OAuth callback + workout proxy + approve-before-write endpoint in
`api/`, three screenshots in `docs/screenshots/`, submission copy in
`docs/submission-copy.md`. OAuth app registered (Development, scopes
read-workout / modify-routine / read-exercise) and real-account connect
verified 2026-12-19. Write-back is implemented for add-backoff-set
proposals (server re-derives the proposal, PUTs the routine, verifies
by re-reading); deload-week stays advice-only. Not yet verified against
a live routine — the test account has no routines. Submitted to Hevy
Labs via Typeform on 2026-12-19 (Asia/Taipei); confirmation received.
Winners are scheduled to be announced on 2027-01-20.

## Layout

- `src/analytics.js` — signal computation (pure functions, tested)
- `src/hevy-client.js` — Hevy API client (OAuth bearer + personal key)
- `src/agent.js` — brief generation from signals (template-based,
  optional LLM polish behind a flag)
- `src/mock-data.js` — realistic demo workouts for judges without data
- `test/analytics.test.js` — node:test suite

## Run

```
node --test
node src/demo.js
```

## Rules compliance notes

- Hevy Pro not required during the competition period.
- OAuth app works for up to 10 accounts before review; judges test with
  their own accounts.
- No user data used to train models; no secrets in repo or submission.
- Submission (live link, repo, three screenshots, Typeform entry) was
  completed on 2026-12-19, ahead of the 2027-01-16 23:59 PST deadline
  (2027-01-17 15:59 Asia/Taipei).
