# 3SPADA — Database Access Control Matrix

Status: source-code review / adopted access policy  
Branch: `chore/clean-code-optimization`  
Scope: Cloudflare Worker + D1 schema + public API response review  
Last reviewed: 2026-12-28

Implementation update: Staff division-scoped match-stat creation and Manager/Admin-only global bracket configuration are implemented on this branch. Runtime role testing remains pending because only an Admin account currently exists.

## 1. Security baseline

**Default deny; explicit allow.** Browser clients must never connect directly to D1 or receive database credentials. All data access must pass through the Cloudflare Worker. Every route must authenticate where required, authorize the actor for the requested operation and target record, and return only the minimum fields needed.

CORS is a browser-origin policy, not an authentication or authorization boundary. A caller can invoke a public Worker endpoint outside a browser. API authorization and response minimization remain mandatory.

Cloudflare account/D1 console access is a separate control plane. It must be restricted through Cloudflare account roles, MFA, and least-privilege membership; application API roles do not restrict dashboard users.

## 2. Database inventory

The current `backend/worker/schema.sql` defines 15 tables:

| Table | Classification | Intended access |
|---|---|---|
| `users` | Highly sensitive / personal | Worker internal; self-service projection; limited admin operations |
| `divisions` | Public + internal fields | Public active division projection; admin full management |
| `division_membership_history` | Internal / audit | Admin; narrowly scoped member history if a feature requires it |
| `audit_logs` | Highly sensitive / security | Admin-only read; Worker-only write |
| `attendance` | Personal / internal | Member's own rows; authorized staff/admin operations |
| `attendance_national_holidays` | Public reference data | Worker; public holiday projection if needed |
| `attendance_session_closures` | Internal operational | Worker scheduler only |
| `match_stats` | Personal / internal performance | Member's own rows; authorized staff/manager/admin operations |
| `events` | Public content | Public read; admin write |
| `team_matches` | Public content | Public read; admin write |
| `sponsors` | Public content | Public read; admin write |
| `site_content` | Mixed public configuration/content | Worker-only write; public read through an allowlist only |
| `announcements` | Authenticated content | Authenticated member read; manager/admin write |
| `achievements` | Public content | Public read; admin write |
| `community_stories` | Mixed CMS / public content | Public published rows only; admin full management |

## 3. Role policy

| Role | Allowed data and purpose | Explicitly not allowed |
|---|---|---|
| Public / visitor | Published website content, public events/results, public division summaries, explicitly approved public roster/story fields | Account records, private profile fields, attendance, internal performance reports, audit logs, secrets |
| Community | Own profile, own attendance, own match history/report; public features | Other members' private data; staff/admin operations |
| Player | Own profile, attendance, match history/report; public features | Other members' private data; staff/admin operations |
| Staff | Assigned operational workflows; may create match statistics only for players/community members in the Staff member's assigned division | Cross-division records, global configuration changes, account/role administration, audit logs, unrestricted user exports; unassigned Staff are denied division-scoped writes |
| Manager | Organization-wide match statistics, manager reports, team-level performance, announcements, and global community bracket configuration | Admin account/role management, secrets, unrestricted audit logs |
| Admin | Account, role, division, attendance, content, CMS and audit administration | Password plaintext, JWT signing secret, Supabase service-role key, Challonge key, or direct access to user passwords |

Role alone should not grant broad access to every row. Staff division scope is enforced server-side using `users.division_id` from the authenticated actor record and the target player's division. A Staff account with `division_id = NULL` is denied division-scoped writes. Manager is organization-wide by policy; Admin remains unrestricted within application operations.

## 4. Endpoint access matrix — observed source behavior

| Endpoint | Current access in Worker | Data returned / operation | Review |
|---|---|---|---|
| `GET /api/health` | Public | Service and DB connected status | Acceptable; keep response minimal |
| `GET /api/announcements` | Any authenticated user | Announcement list | Intended |
| `POST /api/announcements` and item mutations | Manager/admin | Create/update/delete announcements | Intended |
| `POST /api/stats` | Staff/admin | Create match statistics for a player/community member | Staff is restricted to assigned division; Manager/Admin are organization-wide; unassigned Staff denied |
| `GET /api/stats/all` | Manager/admin | Up to 500 match records | Internal |
| `PUT /api/stats/:id` | Manager/admin | Update match record | Intended |
| `DELETE /api/stats/:id` | Admin | Delete match record | Intended |
| `GET /api/reports/summary`, `/api/reports/all` | Manager/admin | Team performance summaries/reports | Internal |
| `POST /api/attendance` | Authenticated user | Create own attendance for today | Intended |
| `GET /api/attendance/me`, `/api/stats/me`, `/api/reports/me` | Authenticated user | Own attendance/statistics/report | Intended; user ID is derived from token |
| `GET /api/leaderboard/top` | Authenticated user | Top-three aggregate performance | Intended; verify public/member disclosure policy |
| `GET /api/admin/audit-logs` | Admin | Audit log details | Restricted correctly |
| `GET /api/admin/users` and admin user mutations | Admin | Account list and account administration | Restricted correctly; keep sensitive columns out of list |
| `/api/admin/community-stories*` | Admin | CMS and member selection data | Restricted correctly |
| `GET /api/divisions` | Public | Active division details and member counts | Intended public projection |
| `/api/admin/divisions*` | Admin | Division administration/history | Admin-only |
| `GET /api/weekly-player`, `/image` | Public | Published spotlight metadata/image | Confirm only approved fields are stored |
| `PUT/DELETE /api/weekly-player` | Admin | Spotlight and storage mutation | Restricted correctly |
| `GET /api/events`, `/matches`, `/sponsors`, `/achievements` | Public | Public website content | Intended |
| `PUT /api/community-bracket` | Manager/admin | Configure global community bracket URL | Staff denied; global configuration is not a division-scoped Staff task |
| `GET /api/community-bracket`, `/data` | Public | Bracket URL and tournament information | Intended only if tournament is public |
| `PUT /api/content` | Admin | Allowlisted public content keys | Restricted correctly |
| `GET /api/content`, `/api/site-content` | Public | **All** key/value rows in `site_content` | **P1: narrow to explicit public-key allowlist** |
| `GET /api/attendance/all` | Admin | Up to 200 attendance rows and member names | Restricted correctly |
| `POST/PUT/DELETE /api/admin/attendance*` | Admin | Attendance administration | Restricted correctly |
| `POST /api/register`, `/api/login` | Public + auth rate limit | Registration/login | Registration is forced to community role |
| `POST /api/me/profile-photo`, `profile-banner` | Authenticated user | Upload to own generated object path | Check body-size enforcement and upload throttling |
| `GET/PUT /api/me`, `PUT /api/me/password` | Authenticated user | Own profile/password | Intended; never return password hash |
| `GET /api/reports/top10` | Public | Public ranking including score derived partly from attendance | **P1: decide whether attendance-derived score may be public** |
| `GET /api/dashboard/analytics` | Public | Aggregate counts and monthly growth | Acceptable if only aggregate data is intended |
| `GET /api/community-stories` | Public | Published stories and public profile fields | Intended; only published rows are selected |
| `GET /api/roster` | Public | Team roster including age and in-game player ID | **P1: remove age and Game ID unless explicitly consented/public** |
| `GET /api/community-roster` | Public | Community roster including in-game player ID | **P1: remove Game ID unless explicitly consented/public** |

## 5. Confirmed source-level findings

### P1 — Public roster returns private-or-sensitive profile fields
The public roster query currently selects `age` and `in_game_player_id`. The community roster also selects `in_game_player_id`. The community frontend currently renders the Game ID.

Recommended response contract:
- Public roster: only approved display fields such as display name, IGN, public role, public rank, public photo, and public division.
- Age: private by default; if age is genuinely needed, use an explicit consent/visibility setting and avoid exposing exact age.
- In-game player ID: private by default; expose only if the member has opted in or the feature's documented purpose requires it.

### P1 — Public top-ten score incorporates attendance
`GET /api/reports/top10` is public. Its `overall_score` is calculated from match rating and attendance rate. This exposes an attendance-derived signal even though raw attendance rows are protected.

Recommended options:
1. Public leaderboard uses match-only metrics; or
2. Keep attendance contribution internal and expose a separate public score with documented formula and consent.

### P1 — Public content endpoint reads the entire configuration table
`GET /api/content` and `GET /api/site-content` currently select every `key,value` row from `site_content`. Although current writes use allowlisted content keys and other known rows are intended for public features, returning the entire table creates a future secret/configuration disclosure risk.

Recommended fix: define a single explicit allowlist of public keys and return only those keys. Internal configuration must use separate storage or remain inaccessible from public read routes.

### P2 — Public API surface must not be confused with CORS
The Worker uses an origin allowlist, but CORS does not prevent command-line clients or server-to-server callers. Public endpoints must be safe by design. All private endpoints must enforce authentication and authorization independently of Origin.

### P2 — Account-level database access is outside application RBAC
The D1 binding is declared in Wrangler for Worker use. This does not prove that Cloudflare dashboard access is restricted. Verify Cloudflare account members, role assignments, MFA, API tokens, and D1 permissions separately. Never distribute D1 credentials or broad Cloudflare API tokens to frontend users or ordinary developers.

## 6. Target data projection policy

- `users`: never return `password_hash` or `token_version`; do not expose email/age/Game ID by default; self profile uses a deliberate projection; admin list uses a minimal projection.
- `attendance`: member sees own rows; staff/admin see only operationally necessary scope; public never receives raw rows.
- `match_stats`: member sees own detailed rows; staff/manager/admin receive only assigned operational/team scope; public gets only approved aggregates.
- `audit_logs`: admin-only; never expose to public, community, player, staff, or manager by default.
- `site_content`: public allowlist only; internal operational keys separated.
- `community_stories`: public receives published stories only; draft/unpublished rows remain admin-only.
- Storage: private service-role key remains Worker secret; public object URLs must contain only assets deliberately designated public.

## 7. Remediation order

1. Remove exact age and Game ID from public roster responses unless an explicit opt-in/public visibility setting is approved.
2. Replace public attendance-weighted leaderboard score with a match-only public metric, or formally approve and document the attendance disclosure.
3. Replace whole-table public `site_content` read with an explicit public-key allowlist.
4. Add a route-by-route authorization test matrix: no token, invalid token, community, player, staff, manager, admin, and cross-user ID attempts.
5. Review Cloudflare account/D1 access, production vs staging isolation, secrets, and backups with an authorized account operator.
6. Add a data inventory and access policy to the project release checklist; every new table/endpoint must declare classification, purpose, allowed roles, and response fields.

## 8. Validation boundaries

This document is based on static source inspection of the cleanup branch and the checked-in D1 schema. It is not a live D1 permission inspection, penetration test, Cloudflare account audit, or runtime verification. No database, Worker secret, production configuration, or deployment was changed while preparing this matrix.

**Policy to adopt:** database access is private by default; only the Worker can access D1 at runtime; API routes expose minimum necessary projections; each role receives only the data and actions required for its responsibilities.
