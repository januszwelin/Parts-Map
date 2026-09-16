/* ════════════════════════════════════════════════════════════════════
   SITE URL — the app's own public origin, resolved once
   ════════════════════════════════════════════════════════════════════

   Link-preview metadata, robots.txt and the sitemap all need to know
   where the app actually lives, and the domain isn't settled yet — so
   nothing hardcodes it. Order of trust:

     1. NEXT_PUBLIC_SITE_URL — set this in the Vercel project once the
        real domain exists (e.g. https://partsmap.deepmindfulness.io).
        Always wins, and is the only one to touch by hand.
     2. VERCEL_PROJECT_PRODUCTION_URL — Vercel's stable production
        domain for the project. Correct on prod, survives redeploys.
     3. VERCEL_URL — the per-deployment host (preview builds).
     4. localhost — dev.

   Read on the server only (metadata / robots / sitemap). The
   NEXT_PUBLIC_ prefix is deliberate anyway: it costs nothing and means
   a client component could read it later without a refactor.

   NOTE: this is *not* the same knob as BETTER_AUTH_URL. That one is a
   security control (BetterAuth validates the request Origin against
   it); this one only shapes public metadata. In production they will
   hold the same origin, but they must each be set. */

function normalize(raw: string | undefined): string | null {
  if (!raw) return null;
  // Vercel's env vars are bare hosts ("foo.vercel.app"), a hand-set var
  // is usually a full URL — accept either, and never keep a trailing /
  // (metadataBase + a trailing slash yields "//path" in canonical URLs).
  const trimmed = raw.trim().replace(/\/+$/, "");
  if (!trimmed) return null;
  return /^https?:\/\//.test(trimmed) ? trimmed : `https://${trimmed}`;
}

export const SITE_URL =
  normalize(process.env.NEXT_PUBLIC_SITE_URL) ??
  normalize(process.env.VERCEL_PROJECT_PRODUCTION_URL) ??
  normalize(process.env.VERCEL_URL) ??
  "http://localhost:3000";
