"use client";

import { useLayoutEffect } from "react";
import { usePathname } from "next/navigation";
import { gsap } from "gsap";
import { useTheme } from "./ThemeProvider";

/** Fade the arriving content. Transforming the page would move fixed study tools. */
export function SiteMotion() {
  const pathname = usePathname();
  const { reduceMotion } = useTheme();
  useLayoutEffect(() => {
    if (reduceMotion || document.documentElement.classList.contains("reduce-motion")) return;
    const content = document.querySelector("main") ?? document.querySelector("[data-page-content]");
    if (!content) return;
    const media = gsap.matchMedia();
    media.add("(prefers-reduced-motion: no-preference)", () => {
      gsap.fromTo(content, { opacity: .82 }, { opacity: 1, duration: .2, ease: "power2.out", clearProps: "opacity" });
    });
    return () => media.revert();
  }, [pathname, reduceMotion]);
  return null;
}
