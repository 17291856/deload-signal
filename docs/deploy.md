# Deploy — Deload Signal

Static frontend in `public/`, Vercel serverless functions in `api/`.
No build step, no dependencies.

## Vercel
1. Import the GitHub repo (or `vercel deploy` from this folder).
2. Framework preset: Other. Output directory: `public`.
3. Environment variables:
   - `HEVY_CLIENT_ID` = 98009dfab4b5dc18eed60b425a4c7448
   - `HEVY_CLIENT_SECRET` = the secret Ivan saved (never commit it)
4. After deploy, add `https://<production-domain>/callback` to the OAuth
   app's redirect URIs in https://developers.hevy.com/apps — the app
   currently only allows http://localhost:3000/callback, so production
   connect will fail until this is added.
5. Open the live link, click Connect Hevy, authorize, confirm the
   dashboard shows real workouts (demo data otherwise).

## Local
```
cd public && python3 -m http.server 3000
```
Demo mode works statically. OAuth callback needs the serverless function,
so local connect testing requires `vercel dev` with the env vars set.

## Notes
- Stored Secure Vault credential (custom.hevy) holds the client secret as
  a bearer key for api.hevyapp.com; it cannot be read back or injected
  into the token exchange at hevy.com, so production still needs the
  secret pasted once into Vercel env vars by Ivan.
- Access token cookie expires with the token (1h); refresh-token rotation
  is not yet wired — reconnecting is the current recovery path.
- Write-back (PUT /v1/routines) is proposal-only in the UI until the
  routine mapping is tested against a real account.
