import type { MetadataRoute } from "next";
import { SITE_DESCRIPTION, SITE_NAME } from "@/lib/site";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: SITE_NAME,
    short_name: "Midland RP",
    description: SITE_DESCRIPTION,
    start_url: "/?source=pwa",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#030503",
    theme_color: "#030503",
    categories: ["games", "entertainment", "social"],
    // Generated from /logo-sm.webp on the brand background.
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "My Garage", short_name: "Garage", url: "/garage", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
      { name: "My Profile", short_name: "Profile", url: "/profile", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
      { name: "VIP Store", short_name: "VIP", url: "/vip-store", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
    ],
  };
}
