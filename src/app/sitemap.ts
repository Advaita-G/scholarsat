import type { MetadataRoute } from "next";
import { allSkills } from "@/lib/skills";

const SITE = process.env.SITE_URL ?? "https://scholarsat.com";

/** Public, signed-out-indexable pages. Anything behind login lives behind /api and the app shell. */
export default function sitemap(): MetadataRoute.Sitemap {
  return ["", "/practice", "/tutor", "/resources", "/sat", ...allSkills().map((s) => `/sat/${s.slug}`), "/privacy", "/terms"].map((path) => ({
    url: `${SITE}${path}`,
    lastModified: new Date(),
    changeFrequency: "weekly",
    priority: path === "" ? 1 : path.startsWith("/sat") ? 0.7 : 0.5,
  }));
}
