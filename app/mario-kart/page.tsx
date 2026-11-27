import { pageMetadata } from "@/lib/site"
import MarioKartPage from "./mario-kart-page"

export const metadata = pageMetadata({
  title: "Mario Kart – Web Scraping",
  description: "Web scraping et analyse des records mondiaux de Mario Kart 8 : extraction, nettoyage, export CSV et analyse de performance.",
  path: "/mario-kart/",
})

export default function Page() {
  return <MarioKartPage />
}
