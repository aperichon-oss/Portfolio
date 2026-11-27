import { pageMetadata } from "@/lib/site"
import AboutPage from "./about-page"

export const metadata = pageMetadata({
  title: "À propos",
  description: "Parcours, compétences et expériences d'Aurélie Perichon : IA, data, automatisation et agents, de Air Liquide au MSc AI Applied to Business.",
  path: "/about/",
})

export default function Page() {
  return <AboutPage />
}
