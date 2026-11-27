import type { Metadata } from "next"

/** Public origin of the deployed site (GitHub Pages by default). */
export const siteOrigin = (process.env.NEXT_PUBLIC_SITE_URL || "https://aperichon-oss.github.io").replace(/\/$/, "")
export const basePath = process.env.NEXT_PUBLIC_BASE_PATH || ""

export const siteName = "Aurélie Perichon – Portfolio"
export const siteDescription =
  "Étudiante en MSc AI Applied to Business. Projets IA & data : agents IA, RAG, SEO/GEO, web scraping et dashboards."

/** Absolute URL for a site path such as "/synapse/". */
export function absoluteUrl(path = "/") {
  const normalized = path.startsWith("/") ? path : `/${path}`
  return `${siteOrigin}${basePath}${normalized}`
}

const ogImage = {
  url: absoluteUrl("/og-image.png"),
  width: 1200,
  height: 630,
  alt: "Aurélie Perichon – Portfolio IA & Data",
}

/** Per-page metadata: title, description, canonical URL and social preview. */
export function pageMetadata({ title, description, path }: { title?: string; description: string; path: string }): Metadata {
  const url = absoluteUrl(path)
  const fullTitle = title ? `${title} | Aurélie Perichon` : "Aurélie Perichon | Portfolio IA & Data"

  return {
    title: title ?? { absolute: fullTitle },
    description,
    alternates: { canonical: url },
    openGraph: {
      type: "website",
      locale: "fr_FR",
      alternateLocale: ["en_US"],
      siteName,
      url,
      title: fullTitle,
      description,
      images: [ogImage],
    },
    twitter: {
      card: "summary_large_image",
      title: fullTitle,
      description,
      images: [ogImage.url],
    },
  }
}

export const sitePages = [
  { path: "/", priority: 1 },
  { path: "/about/", priority: 0.9 },
  { path: "/supply-brain/", priority: 0.8 },
  { path: "/synapse/", priority: 0.8 },
  { path: "/eugenia-school/", priority: 0.8 },
  { path: "/zigzag/", priority: 0.7 },
  { path: "/mario-kart/", priority: 0.7 },
]
