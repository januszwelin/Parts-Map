import type { NextConfig } from "next";

/* ════════════════════════════════════════════════════════════════════
   SECURITY HEADERS — applied to every route
   ════════════════════════════════════════════════════════════════════

   ⚠ Do not remove 'unsafe-inline' from script-src. It is load-bearing.
   Removing it does not white-screen the app — it does something worse:
   every page still paints its server-rendered HTML and then sits there
   completely inert. No dragging, no arrows, no sign-in. It looks fine.

   Why it has to be there: Next 16's App Router ships the React Server
   Components flight payload as *inline* <script>self.__next_f.push(…)
   </script> tags — 6 on /, 7 on /sign-in, 9 on /privacy. Those carry the
   data React hydrates from. `script-src 'self'` permits same-origin
   *external* scripts only; inline scripts need 'unsafe-inline', a nonce,
   or a hash. There is no way to make Next stop emitting them.

   The nonce route is closed, for two independent reasons:
     • Nonces require dynamic rendering — Next injects them during SSR
       from the request's CSP header, and a statically prerendered page
       has no request. Our /, /sign-in, /privacy and /reset-password all
       build static. Going dynamic app-wide to buy a nonce would also
       cost static optimization and CDN caching.
     • On this exact stack it doesn't work anyway: Turbopack never stamps
       the nonce onto the framework's own <script> tags.
       https://github.com/vercel/next.js/issues/96063 (closed, not planned)
       https://github.com/vercel/next.js/discussions/81703
       Both land on the same conclusion — keep 'unsafe-inline'.
   And the two can't be combined as a fallback: a policy carrying both a
   nonce and 'unsafe-inline' makes browsers ignore 'unsafe-inline'.

   (An earlier revision of this file argued enforcement was safe because
   "there are no inline scripts." That premise was simply false, and it
   is how a policy that breaks every page got shipped. Measured: DOM after
   load 56,191 bytes with the policy enforced vs 91,391 with it stripped —
   same build, same browser, header the only difference.)

   So script-src is loose and everything else stays strict and ENFORCED.
   That trade is cheap here, because the injection surface it would defend
   is already closed in the app itself:
     • no dangerouslySetInnerHTML / innerHTML / insertAdjacentHTML /
       document.write / eval / new Function / DOMParser anywhere in the
       codebase; no authored <script> tags, no next/script
     • all user text (part names, notes, arrow labels) reaches the DOM as
       React text children, which React escapes
     • the SVG export — the one place we concatenate strings into markup —
       runs every user string through escapeXml (lib/exports.ts) and
       constrains colors to a hex regex via safeColor (lib/persistence.ts);
       both import paths validate through parseMapJson, server-side too
       (app/api/maps/route.ts). Rasterization goes through <img>, which
       cannot execute script whatever the SVG contains.

   connect-src 'self' is the directive that actually matters for this app.
   These are sensitive psychological records; the risk worth engineering
   against is exfiltration, and this pins every browser fetch to our own
   origin. Verified in the built chunks: no external script or fetch
   origins at all (fonts are next/font/google, self-hosted at build time).
   Adding analytics, a font CDN or an embed later means adding its source
   here, or it will simply not load.

   style-src keeps 'unsafe-inline' on purpose: the canvas leans on React
   inline style={{}} attributes everywhere, which no nonce can cover.
   img-src allows blob:/data: for the PNG export and generated icons.
   frame-ancestors is the clickjacking control. Exactly one outside origin
   may embed the tool: the DMC Circle community. X-Frame-Options is not sent because it has no way to name an
   allowed origin; DENY would block Circle too. Signing in inside the embed
   is not expected to work (the session cookie is third-party there); the
   canvas itself needs no account.

   'unsafe-eval' in development only: React's dev build uses eval to
   reconstruct server-side error stacks in the browser. Production needs
   none, and headers() applies in dev too — without this branch, `npm run
   dev` breaks the same way production did. */

const isDev = process.env.NODE_ENV === "development";

const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' blob: data:",
  "font-src 'self' data:",
  "connect-src 'self'",
  "frame-ancestors https://deepmindfulness.circle.so",
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'",
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: csp },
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

/* Nothing the API returns should ever touch a disk cache. A map body is the
   most sensitive payload this app moves, and map *titles* are disclosive on
   their own — people name maps after what they're working on. With no cache
   directives a 200 is heuristically cacheable, so a response can settle into
   the HTTP cache of whatever computer it was opened on and outlive signing
   out, which is the same shared-device remanence the sign-out handler guards
   against.

   This is set here, statically, rather than only on each handler: a rule on
   the route can be forgotten the next time someone adds an endpoint, and this
   one cannot. The handlers set it too — there it documents intent right where
   the sensitive payload is built. Same value, so nothing conflicts. */
const apiCacheHeaders = [
  { key: "Cache-Control", value: "private, no-store" },
];

const nextConfig: NextConfig = {
  // Nothing gains from announcing the framework in a header.
  poweredByHeader: false,
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      { source: "/api/:path*", headers: apiCacheHeaders },
    ];
  },
};

export default nextConfig;
