import { pageMetadata } from "@/lib/site"
import ZigzagPage from "./zigzag-page"

export const metadata = pageMetadata({
  title: "ZigZag – Jeu multijoueur",
  description: "Jeu de dessin multijoueur en temps réel inspiré de Gartic Phone : Next.js, Supabase Realtime, PostgreSQL et Google OAuth.",
  path: "/zigzag/",
})

export default function Page() {
  return <ZigzagPage />
}
