// Hevy API client. Base: https://api.hevyapp.com
// OAuth: Authorization: Bearer <access_token> (1h, refresh rotates)
// Personal key (Hevy Pro, own account only): api-key header
// Docs: https://developers.hevy.com/authentication

const BASE = 'https://api.hevyapp.com';

export class HevyClient {
  constructor({ accessToken = null, apiKey = null, fetchFn = fetch } = {}) {
    this.accessToken = accessToken;
    this.apiKey = apiKey;
    this.fetchFn = fetchFn;
  }

  headers() {
    const h = { accept: 'application/json' };
    if (this.accessToken) h.authorization = `Bearer ${this.accessToken}`;
    else if (this.apiKey) h['api-key'] = this.apiKey;
    return h;
  }

  async get(path) {
    const res = await this.fetchFn(`${BASE}${path}`, { headers: this.headers() });
    if (!res.ok) throw new Error(`Hevy API ${res.status} on ${path}`);
    return res.json();
  }

  // pageSize caps at 10 for workouts/routines, 100 for exercise templates.
  async listWorkouts({ maxPages = 20 } = {}) {
    const all = [];
    for (let page = 1; page <= maxPages; page += 1) {
      const data = await this.get(`/v1/workouts?page=${page}&pageSize=10`);
      const batch = data.workouts ?? [];
      all.push(...batch);
      if (batch.length < 10) break;
    }
    return all;
  }

  async listRoutines() {
    const data = await this.get('/v1/routines?page=1&pageSize=10');
    return data.routines ?? [];
  }

  async exerciseHistory(exerciseTemplateId) {
    return this.get(`/v1/exercise_history/${exerciseTemplateId}`);
  }

  async userInfo() {
    return this.get('/v1/user/info');
  }
}

export function authorizeUrl({ clientId, redirectUri, state }) {
  const q = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    state,
  });
  return `https://hevy.com/oauth/authorize?${q}`;
}

// Server-side only: client secret must never reach the browser.
export async function exchangeCode({ code, clientId, clientSecret, fetchFn = fetch }) {
  const res = await fetchFn('https://hevy.com/api/token', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'authorization_code',
      code,
      client_id: clientId,
      client_secret: clientSecret,
    }),
  });
  if (!res.ok) throw new Error(`Hevy token exchange ${res.status}`);
  return res.json(); // access_token, refresh_token, user_id, username, profile_pic
}

export async function refreshTokens({ refreshToken, clientId, clientSecret, fetchFn = fetch }) {
  const res = await fetchFn('https://hevy.com/api/token', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'refresh_token',
      refresh_token: refreshToken,
      client_id: clientId,
      client_secret: clientSecret,
    }),
  });
  if (!res.ok) throw new Error(`Hevy token refresh ${res.status}`);
  return res.json(); // save the NEW refresh token before using the access token
}
