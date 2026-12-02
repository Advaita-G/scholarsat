import { gsap } from "gsap";
import { ScrollToPlugin } from "gsap/ScrollToPlugin";

gsap.registerPlugin(ScrollToPlugin);

export const questionBankSession = "/practice/play?section=rw&limit=5";

export function quietPlayback(element: Element, preference = matchMedia("(prefers-reduced-motion: reduce)")) {
  return !element.closest("[data-full-motion]") && (preference.matches || document.documentElement.classList.contains("reduce-motion"));
}

export function turnTo(id: string, event: {preventDefault: () => void}) {
  const stop = document.getElementById(id);
  if (!stop) return;
  event.preventDefault();
  if (location.hash !== "#" + id) history.pushState(null, "", "#" + id);
  const reduced = quietPlayback(stop);
  gsap.killTweensOf(window, "scrollTo");
  if (reduced) {
    stop.scrollIntoView({ behavior: "instant" });
    return;
  }
  const offsetY = parseFloat(getComputedStyle(stop).scrollMarginTop) || 0;
  gsap.to(window, { scrollTo: { y: stop, offsetY, autoKill: true }, duration: .45, ease: "power2.out" });
}
