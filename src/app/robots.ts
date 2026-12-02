import type { MetadataRoute } from "next";
import { AI_CRAWLERS } from "@/lib/ai-crawlers";

const SITE = process.env.SITE_URL ?? "https://scholarsat.com";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      { userAgent: "*", allow: "/", disallow: ["/api/", "/onboarding/finish", "/practice/play"] },
      { userAgent: AI_CRAWLERS, disallow: "/" },
    ],
    sitemap: `${SITE}/sitemap.xml`,
  };
}
