import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

/* ════════════════════════════════════════════════════════════════════
   ROBOTS — the canvas stays out of search; the front door doesn't
   ════════════════════════════════════════════════════════════════════

   Client's call: /sign-in and /privacy are the public face and may be
   indexed; the map itself is not something people should arrive at from
   a Google result, and /reset-password carries a one-time token in the
   query string that must never be crawled or logged anywhere.

   Search engines honour longest-match, so the two Allow lines win over
   the blanket Disallow for those paths only.

   The second group is the reason this file isn't three lines: the tool
   is launched from a link posted in Circle, and link-preview bots fetch
   the page to read its OG tags. Most of them honour robots.txt, so a
   blanket Disallow would strip the preview card off every share. They
   are unwrapping a link, not building an index — so they get the app
   itself (minus the API and the token'd reset route), while the
   noindex on / (see app/page.tsx) keeps real indexers out regardless. */

const PREVIEW_BOTS = [
  "facebookexternalhit",
  "Twitterbot",
  "Slackbot",
  "Slackbot-LinkExpanding",
  "LinkedInBot",
  "Discordbot",
  "WhatsApp",
  "TelegramBot",
  "Iframely",
];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/privacy", "/sign-in"],
        disallow: "/",
      },
      {
        userAgent: PREVIEW_BOTS,
        allow: "/",
        disallow: ["/api/", "/reset-password"],
      },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
