import { pageMetadata } from "@/lib/site"
import EugeniaSchoolPage from "./eugenia-school-page"

export const metadata = pageMetadata({
  title: "Eugenia School – SEO/GEO",
  description: "Refonte et audit SEO/GEO du site d'Eugenia School : prototype React/Vite/Tailwind, architecture de contenu et stratégie de visibilité.",
  path: "/eugenia-school/",
})

export default function Page() {
  return <EugeniaSchoolPage />
}
