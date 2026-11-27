"use client"

import { useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { ArrowLeft, Bot, Download, FileJson, MessageSquare, RefreshCcw } from "lucide-react"
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts"
import { Header } from "@/components/header"
import { Footer } from "@/components/footer"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { useLanguage } from "@/lib/language-context"
import {
  AnalyticsLoadError,
  buildAnalyticsSummary,
  hasRemoteAnalyticsStore,
  loadPortfolioAnalyticsEvents,
  type PortfolioAnalyticsEvent,
  type PortfolioAnalyticsSummary,
} from "@/lib/portfolio-analytics-store"

const dashboardText = {
  fr: {
    back: "Accueil",
    badge: "Analytics maison",
    title: "Dashboard analytics",
    description: "Suivi des visites du portfolio.",
    refresh: "Actualiser",
    exportJson: "Télécharger JSON",
    exportCsv: "Télécharger CSV",
    total: "Pages vues",
    allEvents: "Événements suivis",
    chatbotOpens: "Ouvertures chatbot",
    chatbotMessages: "Messages chatbot",
    chatbotQuestions: "Questions posées au chatbot",
    languages: "Langues",
    pages: "Pages les plus vues",
    timeline: "Vues temporelles par page",
    timelineHelp: "Historique des pages vues sur la période sélectionnée.",
    period: "Période",
    days7: "7 jours",
    days30: "30 jours",
    days90: "90 jours",
    allTime: "Tout",
    recent: "Dernières visites",
    question: "Question",
    noData: "Aucune donnée pour le moment. Navigue sur le portfolio pour générer les premières visites.",
    noQuestions: "Aucune question chatbot pour le moment.",
    accessError: "Lecture impossible. Vérifie que docs/supabase-analytics.sql a bien été exécuté.",
    unreachable: "Supabase est injoignable : le projet a peut-être été mis en pause ou supprimé. Les visites ne sont pas enregistrées tant que ce n'est pas réglé.",
    unauthorized: "Clé d'accès incorrecte.",
    passwordLabel: "Clé d'accès au dashboard",
    passwordPlaceholder: "Mot de passe défini dans Supabase",
    unlock: "Déverrouiller",
    lock: "Verrouiller",
    localMode: "Mode local (ce navigateur uniquement)",
    remoteMode: "Supabase connecté",
    remoteDown: "Supabase injoignable",
    remoteLocked: "Supabase · verrouillé",
    path: "Page",
    language: "Langue",
    date: "Date",
    viewport: "Écran",
  },
  en: {
    back: "Home",
    badge: "Homemade analytics",
    title: "Analytics dashboard",
    description: "Portfolio visit tracking.",
    refresh: "Refresh",
    exportJson: "Download JSON",
    exportCsv: "Download CSV",
    total: "Page views",
    allEvents: "Tracked events",
    chatbotOpens: "Chatbot opens",
    chatbotMessages: "Chatbot messages",
    chatbotQuestions: "Questions asked to the chatbot",
    languages: "Languages",
    pages: "Top pages",
    timeline: "Page views over time",
    timelineHelp: "Page-view history for the selected period.",
    period: "Period",
    days7: "7 days",
    days30: "30 days",
    days90: "90 days",
    allTime: "All",
    recent: "Recent visits",
    question: "Question",
    noData: "No data yet. Browse the portfolio to generate the first visits.",
    noQuestions: "No chatbot questions yet.",
    accessError: "Could not read analytics. Make sure docs/supabase-analytics.sql has been run.",
    unreachable: "Supabase is unreachable: the project may have been paused or deleted. Visits are not being recorded until this is fixed.",
    unauthorized: "Wrong access key.",
    passwordLabel: "Dashboard access key",
    passwordPlaceholder: "Password set in Supabase",
    unlock: "Unlock",
    lock: "Lock",
    localMode: "Local mode (this browser only)",
    remoteMode: "Supabase connected",
    remoteDown: "Supabase unreachable",
    remoteLocked: "Supabase · locked",
    path: "Page",
    language: "Language",
    date: "Date",
    viewport: "Viewport",
  },
}

function downloadFile(filename: string, content: string, type: string) {
  const blob = new Blob([content], { type })
  const url = URL.createObjectURL(blob)
  const link = document.createElement("a")
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}

function toCsv(events: PortfolioAnalyticsEvent[]) {
  const rows = [
    ["id", "type", "path", "language", "referrer", "chatbot_question", "viewport_width", "viewport_height", "created_at"],
    ...events.map((event) => [
      event.id,
      event.type,
      event.path,
      event.language,
      event.referrer,
      event.metadata?.question ?? "",
      String(event.viewport?.width ?? ""),
      String(event.viewport?.height ?? ""),
      event.createdAt,
    ]),
  ]

  return rows
    .map((row) => row.map((cell) => `"${cell.replaceAll('"', '""')}"`).join(","))
    .join("\n")
}

const passwordStorageKey = "portfolio-analytics-dashboard-key"

const chartColors = ["#A855F7", "#06B6D4", "#EC4899", "#22C55E", "#F59E0B", "#EF4444", "#84CC16"]

function getPeriodStart(period: string) {
  if (period === "all") return null
  const days = Number(period)
  if (!Number.isFinite(days)) return null

  const start = new Date()
  start.setHours(0, 0, 0, 0)
  start.setDate(start.getDate() - (days - 1))
  return start
}

function formatDayKey(date: Date) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, "0")
  const day = String(date.getDate()).padStart(2, "0")
  return `${year}-${month}-${day}`
}

function formatChartDay(day: string, locale: string) {
  return new Date(`${day}T12:00:00`).toLocaleDateString(locale, {
    day: "2-digit",
    month: "short",
  })
}

function getXAxisInterval(period: string) {
  if (period === "7") return 0
  if (period === "30") return 2
  if (period === "90") return 6
  return "preserveStartEnd" as const
}

function buildPageTimeline(events: PortfolioAnalyticsEvent[], period: string, locale: string) {
  const pageviews = events.filter((event) => event.type === "pageview")
  const start = getPeriodStart(period)
  const filteredPageviews = start
    ? pageviews.filter((event) => new Date(event.createdAt) >= start)
    : pageviews

  const pageNames = Object.entries(
    filteredPageviews.reduce<Record<string, number>>((acc, event) => {
      acc[event.path] = (acc[event.path] || 0) + 1
      return acc
    }, {}),
  )
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([path]) => path)

  const days: string[] = []
  if (period === "all") {
    const uniqueDays = Array.from(new Set(filteredPageviews.map((event) => formatDayKey(new Date(event.createdAt)))))
    days.push(...uniqueDays.sort())
  } else {
    const count = Number(period)
    const cursor = getPeriodStart(period) || new Date()
    for (let i = 0; i < count; i++) {
      const day = new Date(cursor)
      day.setDate(cursor.getDate() + i)
      days.push(formatDayKey(day))
    }
  }

  return {
    pageNames,
    rows: days.map((day) => {
      const row: Record<string, string | number> = {
        day,
        label: formatChartDay(day, locale),
      }

      pageNames.forEach((page) => {
        row[page] = filteredPageviews.filter((event) => event.path === page && formatDayKey(new Date(event.createdAt)) === day).length
      })

      return row
    }),
  }
}

export default function AnalyticsPage() {
  const { language } = useLanguage()
  const text = dashboardText[language]
  const [summary, setSummary] = useState<PortfolioAnalyticsSummary | null>(null)
  const [events, setEvents] = useState<PortfolioAnalyticsEvent[]>([])
  const [error, setError] = useState("")
  const [loading, setLoading] = useState(true)
  const [period, setPeriod] = useState("7")
  const isRemote = hasRemoteAnalyticsStore()
  const [status, setStatus] = useState<"ok" | "locked" | "down" | "error">(isRemote ? "locked" : "ok")
  const [password, setPassword] = useState("")
  const [passwordInput, setPasswordInput] = useState("")
  const storeMode = !isRemote
    ? text.localMode
    : status === "ok"
      ? text.remoteMode
      : status === "down"
        ? text.remoteDown
        : text.remoteLocked

  const loadAnalytics = async (key = password) => {
    setLoading(true)
    setError("")

    try {
      const loadedEvents = await loadPortfolioAnalyticsEvents(key)
      setSummary(buildAnalyticsSummary(loadedEvents))
      setEvents(loadedEvents)
      setStatus("ok")
      if (key) {
        setPassword(key)
        try { sessionStorage.setItem(passwordStorageKey, key) } catch {}
      }
    } catch (err) {
      const kind = err instanceof AnalyticsLoadError ? err.kind : "misconfigured"
      setSummary(null)
      setEvents([])
      if (kind === "unauthorized") {
        setStatus("locked")
        setPassword("")
        try { sessionStorage.removeItem(passwordStorageKey) } catch {}
        if (key) setError(text.unauthorized)
      } else if (kind === "unreachable") {
        setStatus("down")
        setError(text.unreachable)
      } else {
        setStatus("error")
        setError(text.accessError)
      }
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    let saved = ""
    try { saved = sessionStorage.getItem(passwordStorageKey) || "" } catch {}
    // eslint-disable-next-line react-hooks/set-state-in-effect -- initial fetch of the analytics data
    loadAnalytics(saved)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [language])

  const lockDashboard = () => {
    try { sessionStorage.removeItem(passwordStorageKey) } catch {}
    setPassword("")
    setSummary(null)
    setEvents([])
    setStatus("locked")
  }

  const periodStart = useMemo(() => getPeriodStart(period), [period])
  const periodEvents = useMemo(
    () => periodStart ? events.filter((event) => new Date(event.createdAt) >= periodStart) : events,
    [events, periodStart],
  )
  const periodSummary = useMemo(() => buildAnalyticsSummary(periodEvents), [periodEvents])
  const chartData = useMemo(
    () => buildPageTimeline(events, period, language === "fr" ? "fr-FR" : "en-US"),
    [events, language, period],
  )

  const sortedPages = Object.entries(periodSummary.byPath || {}).sort((a, b) => b[1] - a[1])
  const maxPageViews = Math.max(1, ...sortedPages.map(([, count]) => count))
  const chatbotQuestions = periodEvents
    .filter((event) => event.type === "chatbot_message" && event.metadata?.question)
    .slice()
    .reverse()

  return (
    <div className="min-h-screen bg-background text-foreground">
      <Header />

      <main className="container mx-auto px-4 pt-24 pb-16">
        <Link href="/" className="mb-6 inline-flex items-center gap-2 text-sm text-muted-foreground transition-colors hover:text-foreground">
          <ArrowLeft className="h-4 w-4" />
          {text.back}
        </Link>

        <section className="mb-8 flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
          <div className="max-w-3xl">
            <Badge className="mb-4 bg-primary/15 text-primary hover:bg-primary/15">{text.badge}</Badge>
            <h1 className="mb-3 text-3xl font-bold md:text-5xl">{text.title}</h1>
            <p className="text-base leading-relaxed text-muted-foreground md:text-lg">{text.description}</p>
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <Badge variant="outline" className="border-primary/40 text-primary">{storeMode}</Badge>
              <label className="flex items-center gap-2 text-sm text-muted-foreground">
                {text.period}
                <select
                  value={period}
                  onChange={(event) => setPeriod(event.target.value)}
                  className="rounded-md border border-border bg-background px-3 py-1.5 text-foreground outline-none transition focus:border-primary"
                >
                  <option value="7">{text.days7}</option>
                  <option value="30">{text.days30}</option>
                  <option value="90">{text.days90}</option>
                  <option value="all">{text.allTime}</option>
                </select>
              </label>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {isRemote && status === "ok" && (
              <Button variant="outline" onClick={lockDashboard}>
                {text.lock}
              </Button>
            )}
            <Button variant="outline" onClick={() => loadAnalytics()} disabled={loading}>
              <RefreshCcw className="h-4 w-4" />
              {text.refresh}
            </Button>
            <Button
              variant="outline"
              disabled={!events.length}
              onClick={() => downloadFile("portfolio-analytics.json", JSON.stringify(events, null, 2), "application/json")}
            >
              <FileJson className="h-4 w-4" />
              {text.exportJson}
            </Button>
            <Button
              disabled={!events.length}
              onClick={() => downloadFile("portfolio-analytics.csv", toCsv(events), "text/csv;charset=utf-8")}
            >
              <Download className="h-4 w-4" />
              {text.exportCsv}
            </Button>
          </div>
        </section>

        {isRemote && status === "locked" && (
          <Card className="mb-6 border-border/70 bg-card/80 p-5">
            <form
              className="flex flex-col gap-3 sm:flex-row sm:items-end"
              onSubmit={(event) => {
                event.preventDefault()
                if (passwordInput) loadAnalytics(passwordInput)
                setPasswordInput("")
              }}
            >
              <label className="flex flex-1 flex-col gap-2 text-sm text-muted-foreground">
                {text.passwordLabel}
                <input
                  type="password"
                  autoComplete="current-password"
                  value={passwordInput}
                  onChange={(event) => setPasswordInput(event.target.value)}
                  placeholder={text.passwordPlaceholder}
                  className="rounded-md border border-border bg-background px-3 py-2 text-foreground outline-none transition focus:border-primary"
                />
              </label>
              <Button type="submit" disabled={loading || !passwordInput}>{text.unlock}</Button>
            </form>
          </Card>
        )}

        {error ? (
          <Card className="border-destructive/30 bg-destructive/10 p-6 text-destructive">{error}</Card>
        ) : isRemote && status !== "ok" ? null : (
          <div className="grid gap-4 lg:grid-cols-4">
            <Card className="border-border/70 bg-card/80 p-5">
              <p className="text-sm text-muted-foreground">{text.total}</p>
              <p className="mt-2 text-5xl font-bold">{loading ? "..." : periodSummary.pageviews}</p>
            </Card>

            <Card className="border-border/70 bg-card/80 p-5">
              <p className="text-sm text-muted-foreground">{text.allEvents}</p>
              <p className="mt-2 text-5xl font-bold">{loading ? "..." : periodSummary.total}</p>
            </Card>

            <Card className="border-border/70 bg-card/80 p-5">
              <div className="mb-2 flex items-center gap-2 text-sm text-muted-foreground">
                <Bot className="h-4 w-4 text-primary" />
                {text.chatbotOpens}
              </div>
              <p className="text-4xl font-bold">{loading ? "..." : periodSummary.chatbotOpens}</p>
            </Card>

            <Card className="border-border/70 bg-card/80 p-5">
              <div className="mb-2 flex items-center gap-2 text-sm text-muted-foreground">
                <MessageSquare className="h-4 w-4 text-primary" />
                {text.chatbotMessages}
              </div>
              <p className="text-4xl font-bold">{loading ? "..." : periodSummary.chatbotMessages}</p>
            </Card>

            <Card className="border-border/70 bg-card/80 p-5 lg:col-span-4">
              <div className="mb-5 flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
                <div>
                  <h2 className="text-lg font-semibold">{text.timeline}</h2>
                  <p className="text-sm text-muted-foreground">{text.timelineHelp}</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {chartData.pageNames.map((page, index) => (
                    <Badge key={page} variant="outline" className="border-border/70">
                      <span className="mr-2 h-2 w-2 rounded-full" style={{ backgroundColor: chartColors[index % chartColors.length] }} />
                      {page}
                    </Badge>
                  ))}
                </div>
              </div>
              {chartData.pageNames.length ? (
                <div className="h-80 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={chartData.rows} margin={{ top: 8, right: 18, left: -20, bottom: 18 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(148, 163, 184, 0.22)" />
                      <XAxis
                        dataKey="label"
                        stroke="rgba(226, 232, 240, 0.72)"
                        fontSize={12}
                        tickLine={false}
                        axisLine={{ stroke: "rgba(226, 232, 240, 0.28)" }}
                        interval={getXAxisInterval(period)}
                        minTickGap={0}
                        angle={period === "7" ? 0 : -25}
                        textAnchor={period === "7" ? "middle" : "end"}
                        height={period === "7" ? 34 : 52}
                        tick={{ fill: "rgba(226, 232, 240, 0.72)", fontSize: 12 }}
                      />
                      <YAxis
                        stroke="rgba(226, 232, 240, 0.55)"
                        fontSize={12}
                        tickLine={false}
                        axisLine={false}
                        allowDecimals={false}
                        tick={{ fill: "rgba(226, 232, 240, 0.55)", fontSize: 12 }}
                      />
                      <Tooltip
                        contentStyle={{
                          background: "hsl(var(--card))",
                          border: "1px solid hsl(var(--border))",
                          borderRadius: 12,
                          color: "hsl(var(--foreground))",
                        }}
                        labelStyle={{ color: "hsl(var(--foreground))" }}
                      />
                      {chartData.pageNames.map((page, index) => (
                        <Line
                          key={page}
                          type="monotone"
                          dataKey={page}
                          stroke={chartColors[index % chartColors.length]}
                          strokeWidth={2}
                          dot={false}
                          activeDot={{ r: 4 }}
                        />
                      ))}
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">{text.noData}</p>
              )}
            </Card>

            <Card className="border-border/70 bg-card/80 p-5 lg:col-span-4">
              <h2 className="mb-4 text-lg font-semibold">{text.languages}</h2>
              <div className="flex flex-wrap gap-2">
                {Object.entries(periodSummary.byLanguage || {}).length ? (
                  Object.entries(periodSummary.byLanguage || {}).map(([lang, count]) => (
                    <Badge key={lang} variant="outline" className="border-primary/40 px-3 py-1 text-sm">
                      {lang.toUpperCase()} - {count}
                    </Badge>
                  ))
                ) : (
                  <p className="text-sm text-muted-foreground">{text.noData}</p>
                )}
              </div>
            </Card>

            <Card className="border-border/70 bg-card/80 p-5 lg:col-span-4">
              <h2 className="mb-4 text-lg font-semibold">{text.chatbotQuestions}</h2>
              <div className="space-y-3">
                {chatbotQuestions.length ? (
                  chatbotQuestions.slice(0, 25).map((event) => (
                    <div key={event.id} className="rounded-lg border border-border/70 bg-background/50 p-3">
                      <div className="mb-2 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                        <Badge variant="outline" className="border-primary/40 text-primary">{event.language.toUpperCase()}</Badge>
                        <span>{event.path}</span>
                        <span>{new Date(event.createdAt).toLocaleString(language === "fr" ? "fr-FR" : "en-US")}</span>
                      </div>
                      <p className="text-sm leading-relaxed text-foreground">{event.metadata?.question}</p>
                    </div>
                  ))
                ) : (
                  <p className="text-sm text-muted-foreground">{text.noQuestions}</p>
                )}
              </div>
            </Card>

            <Card className="border-border/70 bg-card/80 p-5 lg:col-span-4">
              <h2 className="mb-4 text-lg font-semibold">{text.pages}</h2>
              <div className="space-y-3">
                {sortedPages.length ? (
                  sortedPages.map(([page, count]) => (
                    <div key={page}>
                      <div className="mb-1 flex items-center justify-between gap-4 text-sm">
                        <span className="truncate font-medium">{page}</span>
                        <span className="text-muted-foreground">{count}</span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-muted">
                        <div className="h-full rounded-full bg-primary" style={{ width: `${(count / maxPageViews) * 100}%` }} />
                      </div>
                    </div>
                  ))
                ) : (
                  <p className="text-sm text-muted-foreground">{text.noData}</p>
                )}
              </div>
            </Card>

            <Card className="border-border/70 bg-card/80 p-5 lg:col-span-4">
              <h2 className="mb-4 text-lg font-semibold">{text.recent}</h2>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[720px] text-left text-sm">
                  <thead className="text-muted-foreground">
                    <tr className="border-b border-border">
                      <th className="py-3 pr-4">{text.path}</th>
                      <th className="py-3 pr-4">{text.language}</th>
                      <th className="py-3 pr-4">{text.viewport}</th>
                      <th className="py-3">{text.date}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(summary?.recent || []).map((event) => (
                      <tr key={event.id} className="border-b border-border/60">
                        <td className="py-3 pr-4 font-medium">{event.path}</td>
                        <td className="py-3 pr-4">{event.language.toUpperCase()}</td>
                        <td className="py-3 pr-4">
                          {event.viewport?.width && event.viewport?.height
                            ? `${event.viewport.width} x ${event.viewport.height}`
                            : "-"}
                        </td>
                        <td className="py-3">{new Date(event.createdAt).toLocaleString(language === "fr" ? "fr-FR" : "en-US")}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          </div>
        )}
      </main>

      <Footer />
    </div>
  )
}
