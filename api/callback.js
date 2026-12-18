// OAuth callback (Vercel serverless). Client secret stays server-side.
// Env: HEVY_CLIENT_ID, HEVY_CLIENT_SECRET
export default async function handler(req, res) {
  const url = new URL(req.url, `https://${req.headers.host}`);
  const code = url.searchParams.get('code');
  const error = url.searchParams.get('error');
  if (error || !code) {
    res.writeHead(302, { Location: '/?connected=0' });
    return res.end();
  }
  const tokenRes = await fetch('https://hevy.com/api/token', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'authorization_code',
      code,
      client_id: process.env.HEVY_CLIENT_ID,
      client_secret: process.env.HEVY_CLIENT_SECRET,
    }),
  });
  if (!tokenRes.ok) {
    res.writeHead(302, { Location: '/?connected=0' });
    return res.end();
  }
  const tokens = await tokenRes.json();
  const cookie = [
    `hevy_token=${encodeURIComponent(tokens.access_token)}`,
    'HttpOnly', 'Secure', 'SameSite=Lax', 'Path=/', `Max-Age=${tokens.expires_in ?? 3600}`,
  ].join('; ');
  const userCookie = [
    `hevy_user=${encodeURIComponent(tokens.username ?? '')}`,
    'HttpOnly', 'Secure', 'SameSite=Lax', 'Path=/', 'Max-Age=3600',
  ].join('; ');
  res.writeHead(302, { Location: '/?connected=1', 'Set-Cookie': [cookie, userCookie] });
  return res.end();
}
