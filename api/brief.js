// Returns the connected user's recent workouts for client-side signal
// computation. Access token lives in an HttpOnly cookie set by /api/callback.
export default async function handler(req, res) {
  const cookies = Object.fromEntries(
    (req.headers.cookie ?? '').split(';').map((c) => {
      const i = c.indexOf('=');
      return i < 0 ? [c.trim(), ''] : [c.slice(0, i).trim(), decodeURIComponent(c.slice(i + 1))];
    }),
  );
  if (!cookies.hevy_token) {
    res.status(401).json({ error: 'not connected' });
    return;
  }
  const workouts = [];
  for (let page = 1; page <= 20; page += 1) {
    const r = await fetch(`https://api.hevyapp.com/v1/workouts?page=${page}&pageSize=10`, {
      headers: { authorization: `Bearer ${cookies.hevy_token}`, accept: 'application/json' },
    });
    if (!r.ok) {
      res.status(502).json({ error: `hevy api ${r.status}` });
      return;
    }
    const data = await r.json();
    const batch = data.workouts ?? [];
    workouts.push(...batch);
    if (batch.length < 10) break;
  }
  res.status(200).json({ username: cookies.hevy_user || null, workouts });
}
