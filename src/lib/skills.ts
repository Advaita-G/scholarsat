/** Public skill pages: one stable address per SAT skill. Pure. */
import { TAXONOMY, type Section } from "./types";

export type SkillEntry = { slug: string; skill: string; domain: string; section: Section };

export const slugify = (s: string) =>
  s.toLowerCase().replace(/&/g, " and ").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60).replace(/-+$/, "");

export function allSkills(): SkillEntry[] {
  const out: SkillEntry[] = [];
  const used = new Set<string>();
  for (const section of ["rw", "math"] as const)
    for (const d of TAXONOMY[section])
      for (const skill of d.skills) {
        let slug = slugify(skill);
        if (used.has(slug)) slug = `${section}-${slug}`;
        used.add(slug);
        out.push({ slug, skill, domain: d.domain, section });
      }
  return out;
}

export const skillBySlug = (slug: string) => allSkills().find((s) => s.slug === slug) ?? null;
