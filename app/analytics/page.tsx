import type { Metadata } from "next"
import AnalyticsPage from "./analytics-page"

export const metadata: Metadata = {
  title: "Analytics",
  robots: { index: false, follow: false },
}

export default function Page() {
  return <AnalyticsPage />
}
