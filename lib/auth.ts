/* ════════════════════════════════════════════════════════════════════
   AUTH — server-only BetterAuth config
   ════════════════════════════════════════════════════════════════════

   Email + password only for v1 (per the client's call — no Google/magic
   link yet). Auth is optional throughout the app: signing in adds cloud
   maps, but file save/load keeps working with no account at all (see
   the handoff checklist's privacy note — these maps are sensitive, so
   nothing about the canvas itself should ever require an account). */
import "server-only";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { db } from "@/db";
import * as schema from "@/db/schema";
import { sendPasswordResetEmail } from "@/lib/email";

/* The session secret signs cookies and CSRF tokens. Without it better-auth
   falls back to an insecure dev default — fine locally, catastrophic in
   production, and silent either way. Fail the build/boot loudly instead of
   shipping unsigned sessions. */
if (process.env.NODE_ENV === "production" && !process.env.BETTER_AUTH_SECRET) {
  throw new Error(
    "BETTER_AUTH_SECRET is required in production (set it in the deployment env).",
  );
}

/* Same reasoning, for email. Password reset is the only account-recovery
   path this app has. Unconfigured, better-auth still reports success to the
   client ("check your inbox") and no mail is ever sent, so the failure is
   invisible to both the user and the operator — people simply lose access
   to maps they can't get back. Fail the boot instead of degrading silently.
   lib/email.ts refuses to log the link in production as the second lock. */
if (
  process.env.NODE_ENV === "production" &&
  (!process.env.RESEND_API_KEY || !process.env.EMAIL_FROM)
) {
  throw new Error(
    "RESEND_API_KEY and EMAIL_FROM are required in production — without them " +
      "password reset silently does nothing (set both in the deployment env).",
  );
}

const baseURL = process.env.BETTER_AUTH_URL;

export const auth = betterAuth({
  database: drizzleAdapter(db, {
    provider: "pg",
    schema,
  }),
  secret: process.env.BETTER_AUTH_SECRET,
  // Seeds origin checking for CSRF. Explicit, rather than relying on the
  // env var being picked up implicitly.
  ...(baseURL ? { baseURL, trustedOrigins: [baseURL] } : {}),
  emailAndPassword: {
    enabled: true,
    /* A reset must evict whoever else is holding a session. Reset is the
       only recovery lever this app offers, so someone who senses their
       account is compromised has exactly one move — and without this flag
       better-auth leaves existing sessions alive for the rest of their
       7-day rolling life, meaning the intruder keeps reading and rewriting
       that person's maps *after* the victim did the right thing. */
    revokeSessionsOnPasswordReset: true,
    // Delivery lives behind lib/email.ts: Resend when RESEND_API_KEY +
    // EMAIL_FROM are set, otherwise a server-side console.log of the link
    // so the flow stays fully testable locally with zero setup.
    sendResetPassword: async ({ user, url }) => {
      await sendPasswordResetEmail({ to: user.email, url });
    },
  },
  user: {
    /* Deleting an account cascades every saved map (maps.user_id ON DELETE
       cascade) and there is no soft delete, no backup and no autosave by
       design — it is the most destructive action in the app and it cannot
       be undone. Called with no arguments, better-auth only requires a
       session younger than freshAge (24h), so anyone with a few seconds on
       an unlocked device could wipe someone's whole history. The UI passes
       a password instead; see toolbar.tsx / phone-sheets.tsx. */
    deleteUser: {
      enabled: true,
    },
  },
  /* Cross-instance rate limiting. The in-memory default is per-serverless-
     instance and ephemeral, so it barely slows credential stuffing on
     Vercel — persist counters in the DB instead. Enabled in production by
     default (better-auth's own gate); the sign-in/sign-up rules are the
     brute-force chokepoints.

     NOTE: storage:"database" adds a `rateLimit` table (see db/schema.ts) —
     the migration in drizzle/ MUST be applied before deploying this. */
  rateLimit: {
    storage: "database",
    window: 60,
    max: 100,
    customRules: {
      "/sign-in/email": { window: 60, max: 5 },
      "/sign-up/email": { window: 3600, max: 10 },
      "/request-password-reset": { window: 3600, max: 5 },
    },
  },
  // Cross-subdomain SSO (per the handoff checklist's "one identity across
  // the whole DMC suite") is a later-phase decision, not v1 — enable this
  // once a second tool shares the same auth provider:
  // advanced: { crossSubDomainCookies: { enabled: true, domain: ".yourdomain.com" } },
});
