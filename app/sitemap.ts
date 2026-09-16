import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

/* Only the two pages robots.ts lets search engines have. The canvas and
   the token'd reset route are deliberately absent — listing a page here
   while disallowing it in robots.txt is a contradictory signal. */
export default function sitemap(): MetadataRoute.Sitemap {
  const lastModified = new Date();
  return [
    {
      url: `${SITE_URL}/sign-in`,
      lastModified,
      changeFrequency: "yearly",
      priority: 0.8,
    },
    {
      url: `${SITE_URL}/privacy`,
      lastModified,
      changeFrequency: "yearly",
      priority: 0.5,
    },
  ];
}
