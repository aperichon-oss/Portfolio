import { pageMetadata } from "@/lib/site"
import SynapsePage from "./synapse-page"

export const metadata = pageMetadata({
  title: "Synapse – Chatbot RAG",
  description: "Assistant RAG pour la recherche scientifique : 182K+ thèses françaises via HAL, indexation FAISS/BM25 et réponses sourcées.",
  path: "/synapse/",
})

export default function Page() {
  return <SynapsePage />
}
