import type { Metadata } from "next";
import "@xyflow/react/dist/style.css";
import PartsMap from "@/components/parts-map-app";

/* The canvas stays out of search results — people should arrive here from
   the Circle link or their own bookmark, not a search result. app/robots.ts
   disallows the path too; this is the half that also covers crawlers which
   fetch the page anyway. Link-preview bots ignore noindex, so the shared
   card still unfurls. */
export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export default function Page() {
  return <PartsMap />;
}
