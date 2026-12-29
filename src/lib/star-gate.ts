export const STAR_REPO = "Codestarters-Foundation/scholarsat";
export const STAR_STEP = "/onboarding/star";

export function starRequired() {
  return process.env.REQUIRE_GITHUB_STAR === "1";
}

// Keep shared practice links intact. Never redirect a verification to an external site or API.
export function studyDestination(value?: string | null) {
  if (!value || !/^\/[a-z]/.test(value) || /[\\\r\n\t]/.test(value)) return "/dashboard";
  const url = new URL(value, "https://scholarsat.com");
  if (!/^\/(admin|class|daily|dashboard|diagnostics|offline|practice|resources|review|sat|squads|tests|together|tutor|vocab)(\/|$)/.test(url.pathname)) return "/dashboard";
  url.searchParams.delete("_rsc");
  return url.pathname + url.search;
}
