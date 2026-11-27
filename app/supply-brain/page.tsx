import { pageMetadata } from "@/lib/site"
import SupplyBrainPage from "./supply-brain-page"

export const metadata = pageMetadata({
  title: "Supply Brain – Hackathon Mirakl",
  description: "Dashboard d'intelligence supply chain avec agents IA intégrés (Dust.tt, n8n, Supabase) : ventes, stocks, commandes et empreinte CO2.",
  path: "/supply-brain/",
})

export default function Page() {
  return <SupplyBrainPage />
}
