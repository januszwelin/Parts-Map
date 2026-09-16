import type { NextConfig } from "next";

/* ════════════════════════════════════════════════════════════════════
   SECURITY HEADERS — applied to every route
   ════════════════════════════════════════════════════════════════════

   The Content-Security-Policy lives here now, not in a per-request proxy
   (Next 16's renamed middleware), and it is enforced rather than
   report-only. Both of those changed for the same reason.

   The previous setup minted a per-request nonce and shipped the policy
   Report-Only, waiting to be enforced "once the prod console is clean."
   Measured on Next 16.2.10 (2026-09-16): Turbopack never stamps that
   nonce onto the framework's own <script> tags — every page served 19–20
   script tags with zero nonce attributes, and forcing dynamic rendering
   changed nothing. Under `script-src 'self' 'nonce-…' 'strict-dynamic'`,
   'strict-dynamic' discards the 'self' allowance, so enforcing that
   policy would have blocked every script on every page in production.
   A nonce that is never applied isn't a control, it's a comment — and
   the console it was waiting on could never have come back clean.

   So: no nonce, nothing per-request, and therefore no reason to spend a
   middleware invocation on every page view. The policy below is static,
   which also means it now covers /api routes (the old matcher skipped
   them).

   It is safe to enforce because the script surface is closed by
   construction — re-verify each point if this ever changes:
     • every <script> is same-origin /_next/static; no inline scripts,
       no inline event handlers, no third-party tags (no analytics)
     • no eval / new Function in any shipped client chunk, so no
       'unsafe-eval'
     • no Web Workers, no service worker (deliberate — see manifest.ts)
     • the browser only ever fetches this origin (/api/maps); Resend and
       Neon are server-side, where CSP doesn't apply
   Adding an analytics tag, a font CDN, or an embedded video means adding
   its source here, or it will simply not load.

   style-src keeps 'unsafe-inline' on purpose: the canvas leans on React
   inline style={{}} attributes everywhere, which no nonce can cover.
   img-src allows blob:/data: for the PNG export and generated icons.
   frame-ancestors 'none' is the real clickjacking control; the static
   X-Frame-Options below backs it up for older browsers. It also means
   the tool cannot be iframed into Circle — deliberate, and the reason
   the handoff checklist calls for a launch *link* instead. */

const csp = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' blob: data:",
  "font-src 'self' data:",
  "connect-src 'self'",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'",
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: csp },
  // Clickjacking, for browsers predating frame-ancestors.
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  // Sensitive psychological tool — don't leak URLs to anywhere. Also keeps
  // the one-time token in a /reset-password link out of referrer logs.
  { key: "Referrer-Policy", value: "no-referrer" },
  {
    key: "Strict-Transport-Security",
    value: "max-age=63072000; includeSubDomains",
  },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), browsing-topics=()",
  },
];

const nextConfig: NextConfig = {
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;
