# Hevy Labs submission copy — Deload Signal (draft, not submitted)

Deadline: 2027-01-16 23:59 PST = 2027-01-17 15:59 Asia/Taipei
Category: Best AI & Agents Project (also auto-considered for Staff Favorite)

## Project name
Deload Signal

## One-liner
An AI-agent training companion for Hevy that detects overload, stagnation
and neglected lifts, shows the evidence behind every signal, and never
writes back to your account without your approval.

## Description (Typeform long text)
Most training apps either dump charts on you or hide their reasoning
behind a chat box. Deload Signal does neither.

It connects to Hevy via OAuth (read-workout, modify-routine,
read-exercise), pulls your workout history, and computes deterministic
training signals: 4-week rolling tonnage, acute:chronic workload ratio,
estimated-1RM stagnation per lift, and days since each lift was last
trained. An agent layer turns those signals into a short brief — what
changed, why it matters, what to do next session — and every claim cites
the exact numbers behind it. No black box.

When the brief suggests a routine change, it is presented as a diff you
approve or reject. Only approved changes are written back through the
Hevy API, so you stay in control of every change made to your account —
exactly what the Best AI & Agents criteria ask for: useful, reasoning
shown, user in control.

Judges without training history can open the live link and immediately
see the full flow on 9 weeks of demo data: a load spike (ACWR 1.45), two
stalled lifts, one neglected deadlift, and approve/reject proposals.
Connecting a real Hevy account swaps in real signals with the same UI.

Privacy: token exchange happens server-side, the client secret never
reaches the browser, access tokens live in HttpOnly cookies, and no user
data is used to train models.

## Testing instructions for judges
1. Open the live link — demo data loads automatically, no account needed.
2. Scroll: signal cards → agent brief with evidence → proposed
   adjustments with Approve/Reject.
3. Optional: click "Connect Hevy account", authorize the OAuth app, and
   the same dashboard renders your real workout history.
4. Approving a proposal in demo mode is local only; write-back requires a
   connected account.

## Links (fill before submitting)
- Live link: https://deload-signal-ivan-dc02.vercel.app (deployed
  2026-12-18, production READY, SSO protection disabled, demo verified
  HTTP 200; OAuth connect still needs HEVY_CLIENT_SECRET in Vercel env
  and production redirect URI in Hevy Developer Portal)
- Repo: https://github.com/17291856/deload-signal
- Screenshots: docs/screenshots/01-hero-signals.png,
  02-brief.png, 03-proposals.png

## Checklist before Ivan submits
- [x] Deploy to Vercel https://deload-signal-ivan-dc02.vercel.app,
      HEVY_CLIENT_ID env var set
- [ ] Ivan pastes HEVY_CLIENT_SECRET into Vercel env vars (production,
      preview, development), then redeploy
- [ ] Add production redirect URI
      https://deload-signal-ivan-dc02.vercel.app/callback in Hevy
      Developer Portal (currently only http://localhost:3000/callback)
- [ ] Test real OAuth connect end-to-end with Ivan's account
- [x] Push public GitHub repo https://github.com/17291856/deload-signal,
      no secret values in pushed files (checked 2026-12-18)
- [ ] Re-take screenshots from the deployed site if UI changes
- [ ] Ivan submits Typeform before 2027-01-17 15:59 Asia/Taipei
