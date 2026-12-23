# 3SPADA Cloudflare Worker API

This is the migration track for the existing Express + SQLite backend. The original `backend/server.js` and `backend/db.js` are intentionally preserved while endpoints are ported and verified.

## Local development

1. Install dependencies: `npm install`
2. Configure a Hyperdrive binding in `wrangler.jsonc`.
3. Run: `npm run dev`

## Cloudflare configuration

Create a Hyperdrive configuration pointing to the 3SPADA Supabase PostgreSQL database, then replace the placeholder ID in `wrangler.jsonc`. Do not commit database credentials or JWT secrets.

Set production secrets using Wrangler:
- `JWT_SECRET`
- `ADMIN_SETUP_SECRET`

Set `CORS_ORIGIN` to the exact Pages origin and later the custom domain.

## Current migration scope

Initial read-only endpoints:
- `GET /api/health`
- `GET /api/site-content`
- `GET /api/events`
- `GET /api/team-matches`
- `GET /api/sponsors`
- `GET /api/achievements`
- `GET /api/roster`
- `GET /api/community-roster`

Authentication, account management, attendance, player statistics, announcements, and admin write endpoints must be ported and tested before switching production traffic away from the old backend.
