/**
 * Kovimera — single source of truth for product identity.
 * Rename the product here and it changes everywhere in the client.
 */
export const config = {
  name: "Kovimera",
  tagline: "LEARN · PROVE · RISE",
  description:
    "Learn any technology step by step, prove every concept with projects and assessments, and rise with a verified portfolio recruiters can trust.",
  /** API server base URL. Override with NEXT_PUBLIC_API_URL in .env.local */
  apiUrl: (process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000").replace(/\/+$/, ""),
  /** Public site URL (metadataBase / OG). Override with NEXT_PUBLIC_SITE_URL */
  siteUrl: (process.env.NEXT_PUBLIC_SITE_URL || "https://kovimera.craftdev.workers.dev").replace(/\/+$/, ""),
  logo: "/kovimera-icon.svg",
  ogImage: "/kovimera-og.png",
} as const;
