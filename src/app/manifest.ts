import type { MetadataRoute } from "next";

/** Lets phones install ScholarSAT to the home screen and open it like an app. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "ScholarSAT",
    short_name: "ScholarSAT",
    description: "Free, open-source SAT prep.",
    start_url: "/dashboard",
    scope: "/",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#a50c26",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
  };
}
