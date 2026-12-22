# Vairagya Reminders server (Supabase)

- `schema.sql`: run once in Supabase SQL Editor (tables, sync, alert schedule 15/10/5/1 min).
- `index.ts`: Supabase Edge Function **vr-api** (JWT verification OFF). No secrets to set: the function creates its push keys on first start.
- After deploying, open `https://<project-ref>.supabase.co/functions/v1/vr-api/health`. It starts the 30-second alert timer and should show `"ok":true`.
