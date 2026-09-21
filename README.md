# Parts Map

A spatial canvas for Internal Family Systems (IFS) parts work: name your
inner "parts," place each one on a body outline, and draw the
relationships between them.

Next.js 16 (App Router, Turbopack) · React 19 · @xyflow/react 12 ·
Tailwind 4 · BetterAuth · Neon Postgres via Drizzle.

## Local development

```bash
npm install
cp .env.example .env.local   # then fill it in — see below
npm run db:migrate           # apply the schema to your database
npm run dev                  # http://localhost:3000
```

Other scripts: `npm run build`, `npm run lint`, `npm run db:generate`
(new migration from `db/schema.ts`), `npm run db:studio`.

## Environment variables

`.env.local` is gitignored and must never be committed. The same
variables go into the host's project settings for production.

| Variable | Required | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | always | Neon Postgres connection string (use the **pooled** one). |
| `BETTER_AUTH_SECRET` | always | Signs sessions. Generate with `node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"`. |
| `BETTER_AUTH_URL` | always | The origin the app actually runs on. BetterAuth validates the request Origin against it, so a stale value breaks sign-in. |
| `RESEND_API_KEY` | production | Sends password-reset email. |
| `EMAIL_FROM` | production | e.g. `Parts Map <noreply@mail.example.com>`. The domain must be verified in Resend first. |
| `NEXT_PUBLIC_SITE_URL` | optional | Public origin for link-preview metadata, `robots.txt` and the sitemap. Falls back to the host's own production domain. Set it once a custom domain exists. No trailing slash. |

**The production build fails on purpose if `BETTER_AUTH_SECRET`,
`RESEND_API_KEY` or `EMAIL_FROM` is missing** (`lib/auth.ts`). Password
reset is the only account-recovery path in the app, so a deploy where it
silently no-ops would lock people out of maps they cannot recover. Set
the variables before the first build rather than removing the check.

Note that `BETTER_AUTH_URL` and `NEXT_PUBLIC_SITE_URL` hold the same
origin in production but are not the same knob: the first is a security
control, the second only shapes public metadata. Both must be set.

## Deploying

The app is a standard Next.js project and needs no `vercel.json`.

1. Create the project and point it at this repository.
2. Add every variable above to the production environment **before the
   first build**.
3. Provision a Neon database and run `npm run db:migrate` against it
   (`drizzle/` holds the committed migrations).
4. Deploy, then confirm `BETTER_AUTH_URL` matches the final origin — if
   a custom domain is added later, update it and `NEXT_PUBLIC_SITE_URL`
   and redeploy.

### Content Security Policy

`next.config.ts` carries all security headers, including an enforced
CSP. Two things to know before changing it:

- `script-src` must keep `'unsafe-inline'`. Next 16 ships the RSC flight
  payload as inline `<script>` tags, and `'self'` does not cover them —
  tightening this blocks React hydration, and the symptom is a page that
  looks perfectly correct but is completely inert.
- `connect-src 'self'` is the one that matters most here: saved maps are
  sensitive psychological material and cannot be sent to another origin.
  Adding analytics, a font CDN or an embed means adding its source to
  the policy, or it will silently fail to load.

## Privacy posture

Saved maps are sensitive. The deliberate choices: no autosave to
anything but the user's own cloud maps, an opt-in local draft that is
device-scoped and cleared on sign-out, `no-store` on all of `/api`,
`spellCheck={false}` on every field holding the person's own words, and
only `/sign-in` and `/privacy` are indexable. These are decisions, not
defaults — check `app/privacy` before changing any of them.
