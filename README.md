# CuraLoop AI

**Your Health Information, Connected in One Place.**

CuraLoop AI is a health record management and care coordination platform. Patients organize medical documents, get plain-language AI explanations of reports, track medications and appointments, and share access with family caregivers.

> ⚠️ CuraLoop AI provides health information organization and education only. It does not provide medical diagnosis, treatment, or prescription. Always consult a qualified healthcare professional for medical advice.

---

## Quick start

Requires Node.js 20+.

```bash
npm install
cp .env.example .env          # then set AUTH_SECRET (and OPENAI_API_KEY for AI)
npx prisma migrate dev        # creates prisma/dev.db (SQLite)
npm run db:seed               # synthetic DEMO DATA
npm run dev                   # http://localhost:3000
```

### Demo accounts (synthetic DEMO DATA)

| Role | Email | Password | Access |
|---|---|---|---|
| Patient | `ramesh.demo@curaloop.test` | `Demo@1234` | Owner (58 y, documented Diabetes + Hypertension) |
| Caregiver | `priya.demo@curaloop.test` | `Demo@1234` | Full Access |
| Caregiver | `arjun.demo@curaloop.test` | `Demo@1234` | View Reminders only |

All demo reports are generated PDFs stamped **"DEMO DATA – SYNTHETIC SAMPLE – NOT A GENUINE CLINICAL RECORD"**.

---

## Features

| Module | What it does |
|---|---|
| Landing page | Hero, feature cards, how-it-works, security section, footer |
| Auth | Register/login/logout, bcrypt (cost 12), signed HTTP-only JWT session cookie, patient/caregiver roles, rate-limited login & register |
| Onboarding | 3-step wizard (DOB, optional gender/blood group, allergies, documented conditions, emergency contact). Editable in Settings |
| Dashboard | Greeting, profile summary, today's dose checklist, 7-day medication log chart, next appointment, recent reports, conditions, timeline preview, Care Circle activity, quick actions. All from the DB |
| Medical records | Upload PDF/JPG/PNG (≤4 MB, magic-byte validated), private storage, search + filter by category/date, detail view with inline preview, secure download, delete with confirmation |
| AI explanations | PDF text extraction → OpenAI (JSON mode) → validated with Zod → saved. Images go to the vision model. Strict safety prompt (no diagnosis, no normal/abnormal labels, no prescribing, document treated as untrusted data). Clear error + retry when AI is unavailable; nothing is faked |
| Timeline | Auto-built from uploads, medications and appointments. Filter by year/type, search, links to documents and explanations |
| Health guidance | Rule-based educational content for Diabetes, Hypertension, Thyroid, labelled "Educational Content" and highlighted when matching a documented condition |
| Medications | CRUD, morning/evening, start/end, doctor, active flag, daily taken/skipped checklist, history |
| Appointments | CRUD, future-date validation, upcoming vs past, complete/cancel, reminders within 24 h |
| Care Circle | Invite by email, accept/decline, 3 permission levels, change permission, revoke instantly, caregiver patient-switcher, audit log |
| Notifications | In-app (daily medication + appointment reminders, invites, acceptances, AI-ready), read/unread, history, opt-in browser notifications |

### Permission model

| | Owner | Full Access | View Records | View Reminders |
|---|:-:|:-:|:-:|:-:|
| Records, timeline, explanations | ✅ | ✅ | ✅ | — |
| Medications & appointments (view, tick checklist) | ✅ | ✅ | — | ✅ |
| Create / edit / delete | ✅ | ✅ | — | — |
| Manage Care Circle | ✅ | — | — | — |

Checked on the server for every page, action and file request ([src/lib/permissions.ts](src/lib/permissions.ts)). Caregiver membership is re-read from the DB on each request, so revocation is immediate.

---

## Tech stack

Next.js 15 (App Router, Server Actions) · React 19 · TypeScript · Tailwind CSS v4 · shadcn-style components (hand-rolled in `src/components/ui.tsx`) · Lucide icons · Prisma 6 + SQLite · Zod · bcryptjs · jose · unpdf · sonner · Vitest

## Project structure

```
prisma/            schema.prisma, migrations/, seed.ts
scripts/           smoke.ts (pages/permissions), actions-smoke.ts (server actions)
tests/             unit tests (vitest)
storage/           private uploaded files (git-ignored, outside /public)
src/
  middleware.ts    route protection
  app/
    page.tsx       landing
    (auth)/        login, register
    onboarding/
    (app)/         dashboard, records, timeline, medications, appointments,
                   guidance, care-circle, notifications, settings
    actions/       auth.ts, data.ts (all server actions, Zod-validated)
    api/documents/[id]/file   authenticated file streaming
  components/      ui primitives, nav, modals/forms, checklist
  lib/             auth, session, permissions, access, db, storage, extract,
                   ai, events (audit + notifications), rate-limit, queries
```

## Environment variables

| Variable | Required | Description |
|---|---|---|
| `DATABASE_URL` | yes | `file:./dev.db` locally; a Postgres URL in production |
| `AUTH_SECRET` | yes | ≥32 random chars used to sign sessions (`openssl rand -base64 32`) |
| `OPENAI_API_KEY` | for AI | Enables report explanations. Without it, the app shows "AI not configured" |
| `OPENAI_MODEL` | no | Default `gpt-4o-mini` (must support JSON mode + vision for images) |
| `STORAGE_DRIVER` | no | `local` (disk, default) or `db` (database, **required on Vercel**) |
| `STORAGE_DIR` | no | Local private folder, default `./storage` |
| `SEED_DEMO_DATA` | no | `true` seeds demo accounts once during the Vercel build |

## Testing

```bash
npm test             # unit tests: permission rules
npm run build && npm start   # then, in another terminal:
npm run test:e2e     # 125 end-to-end checks against the running server
```

The e2e suites cover: page rendering per role, anonymous redirect, file access (owner 200, anonymous 401, wrong permission 403, other patient 404/IDOR), cross-user data isolation, immediate revocation, register/login (weak password, duplicate, wrong password, HttpOnly cookie, bcrypt hash), onboarding, PDF upload + text extraction, spoofed-file rejection, honest AI failure, medication create/validate/log, appointment date validation, cross-user delete blocked, invite + accept.

## Security notes

- Passwords hashed with bcrypt; sessions are HS256 JWTs in `HttpOnly`, `SameSite=Lax`, `Secure` (in production) cookies.
- Every query is scoped by `patientId` from the server-side context (no client-supplied owner IDs) → IDOR protection.
- Uploads: size limit, magic-byte type check, random storage keys, files outside `/public`, served only via an authorized route with `no-store` and `nosniff`.
- Server Actions get Next.js's built-in Origin/Host check (CSRF protection), plus SameSite cookies.
- Rate limits on login, registration, uploads and AI calls (in-memory; use Redis for multi-instance).
- Audit log for uploads, views by caregivers, downloads, deletions, AI runs, invites, permission changes and revocations.
- AI prompt treats document content as untrusted data; output is schema-validated before saving.

## Deployment (Vercel)

The repo includes [vercel.json](vercel.json) and [scripts/vercel-build.mjs](scripts/vercel-build.mjs). On every deploy the build script:
1. derives a PostgreSQL schema from `prisma/schema.prisma` (SQLite stays the local default),
2. creates/updates the tables with `prisma db push` (it refuses changes that would lose data),
3. seeds the synthetic demo accounts **once** if `SEED_DEMO_DATA=true`,
4. runs `next build`.

**Steps**
1. On [vercel.com/new](https://vercel.com/new), import the GitHub repo. Leave the framework and build settings as detected.
2. In the project, open **Storage → Create Database → Neon (Postgres)** and connect it. This adds `DATABASE_URL`.
3. In **Settings → Environment Variables** add:

   | Name | Value |
   |---|---|
   | `AUTH_SECRET` | 32+ random characters (`openssl rand -base64 32`) |
   | `STORAGE_DRIVER` | `db` |
   | `SEED_DEMO_DATA` | `true` (optional: demo accounts) |
   | `OPENAI_API_KEY` | your key (optional: AI explanations) |

4. **Deployments → Redeploy.** Every push to `main` then deploys automatically.

**Serverless notes**
- Uploads are capped at **4 MB** because Vercel functions reject request bodies over 4.5 MB.
- With `STORAGE_DRIVER=db`, files live in a separate `StoredFile` table and are still served only through the authorized download route. For heavy use, swap [src/lib/storage.ts](src/lib/storage.ts) for a private S3-compatible bucket.
- Rate limits are in-memory per instance. Use Redis/Upstash for strict limits across instances.

## Known limitations (MVP)

- OCR for scanned PDFs is not built in: scanned PDFs show a clear message asking for a JPG/PNG photo, which is read by the vision model.
- File storage is local disk or the database; a dedicated object-storage adapter (S3) is not implemented.
- Invitations are delivered in-app (no outbound email).
- Reminders are generated when the app is opened (no background scheduler/push service).
