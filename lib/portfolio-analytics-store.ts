export type PortfolioAnalyticsEvent = {
  id: string
  type: "pageview" | "chatbot_open" | "chatbot_message"
  path: string
  language: string
  referrer: string
  metadata?: {
    question?: string
  }
  viewport?: {
    width?: number
    height?: number
  }
  createdAt: string
}

export type PortfolioAnalyticsSummary = {
  total: number
  pageviews: number
  chatbotOpens: number
  chatbotMessages: number
  byPath: Record<string, number>
  byLanguage: Record<string, number>
  byType: Record<string, number>
  recent: PortfolioAnalyticsEvent[]
}

const localStorageKey = "portfolio-analytics-events"
const maxStoredEvents = 5000

function getSupabaseConfig() {
  const url = normalizeSupabaseUrl(process.env.NEXT_PUBLIC_SUPABASE_URL)
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  const table = process.env.NEXT_PUBLIC_SUPABASE_ANALYTICS_TABLE || "portfolio_analytics"

  if (!url || !anonKey) return null

  return {
    endpoint: `${url}/rest/v1/${table}`,
    rpcBase: `${url}/rest/v1/rpc`,
    anonKey,
  }
}

function normalizeSupabaseUrl(rawUrl?: string) {
  if (!rawUrl) return ""

  const trimmed = rawUrl.trim().replace(/\/$/, "")
  const dashboardMatch = trimmed.match(/supabase\.com\/dashboard\/project\/([a-z0-9]+)/i)

  if (dashboardMatch?.[1]) {
    return `https://${dashboardMatch[1]}.supabase.co`
  }

  try {
    const parsed = new URL(trimmed)
    return `${parsed.protocol}//${parsed.host}`
  } catch {
    return trimmed
  }
}

function aggregateBy(events: PortfolioAnalyticsEvent[], key: (event: PortfolioAnalyticsEvent) => string) {
  return events.reduce<Record<string, number>>((acc, event) => {
    const value = key(event)
    acc[value] = (acc[value] || 0) + 1
    return acc
  }, {})
}

function readLocalEvents() {
  if (typeof window === "undefined") return []

  try {
    const data = JSON.parse(window.localStorage.getItem(localStorageKey) || "[]")
    return Array.isArray(data) ? (data as PortfolioAnalyticsEvent[]) : []
  } catch {
    return []
  }
}

function writeLocalEvents(events: PortfolioAnalyticsEvent[]) {
  if (typeof window === "undefined") return
  window.localStorage.setItem(localStorageKey, JSON.stringify(events.slice(-maxStoredEvents)))
}

function storeLocalEvent(event: PortfolioAnalyticsEvent) {
  const events = readLocalEvents()
  events.push(event)
  writeLocalEvents(events)
}

function mapSupabaseEvent(row: Record<string, unknown>): PortfolioAnalyticsEvent {
  return {
    id: String(row.id || crypto.randomUUID()),
    type: ["pageview", "chatbot_open", "chatbot_message"].includes(String(row.type))
      ? (String(row.type) as PortfolioAnalyticsEvent["type"])
      : "pageview",
    path: String(row.path || "/"),
    language: String(row.language || "unknown"),
    referrer: String(row.referrer || ""),
    metadata:
      row.metadata && typeof row.metadata === "object"
        ? (row.metadata as PortfolioAnalyticsEvent["metadata"])
        : undefined,
    viewport: {
      width: typeof row.viewport_width === "number" ? row.viewport_width : undefined,
      height: typeof row.viewport_height === "number" ? row.viewport_height : undefined,
    },
    createdAt: String(row.created_at || new Date().toISOString()),
  }
}

export function buildAnalyticsSummary(events: PortfolioAnalyticsEvent[]): PortfolioAnalyticsSummary {
  const pageviews = events.filter((event) => event.type === "pageview")

  return {
    total: events.length,
    pageviews: pageviews.length,
    chatbotOpens: events.filter((event) => event.type === "chatbot_open").length,
    chatbotMessages: events.filter((event) => event.type === "chatbot_message").length,
    byPath: aggregateBy(pageviews, (event) => event.path),
    byLanguage: aggregateBy(events, (event) => event.language),
    byType: aggregateBy(events, (event) => event.type),
    recent: events.slice(-25).reverse(),
  }
}

export async function trackPortfolioAnalyticsEvent(event: Omit<PortfolioAnalyticsEvent, "id" | "createdAt">) {
  const payload: PortfolioAnalyticsEvent = {
    ...event,
    id: crypto.randomUUID(),
    createdAt: new Date().toISOString(),
  }

  const supabase = getSupabaseConfig()

  if (supabase) {
    try {
      const response = await fetch(supabase.endpoint, {
        method: "POST",
        headers: {
          apikey: supabase.anonKey,
          Authorization: `Bearer ${supabase.anonKey}`,
          "Content-Type": "application/json",
          Prefer: "return=minimal",
        },
        body: JSON.stringify({
          id: payload.id,
          type: payload.type,
          path: payload.path,
          language: payload.language,
          referrer: payload.referrer,
          metadata: payload.metadata ?? {},
          viewport_width: payload.viewport?.width ?? null,
          viewport_height: payload.viewport?.height ?? null,
          // created_at is set by the database (default now()).
        }),
        keepalive: true,
      })

      if (!response.ok && process.env.NODE_ENV !== "production") {
        console.warn("[analytics] Supabase insert failed", response.status)
      }
    } catch {
      // Remote store unreachable: drop the event. Storing it in the visitor's
      // own localStorage would be invisible to the site owner anyway.
    }
    return
  }

  storeLocalEvent(payload)
}

export async function trackPortfolioPageview(event: Omit<PortfolioAnalyticsEvent, "id" | "createdAt" | "type">) {
  return trackPortfolioAnalyticsEvent({
    ...event,
    type: "pageview",
  })
}

export type AnalyticsLoadErrorKind = "unauthorized" | "unreachable" | "misconfigured"

export class AnalyticsLoadError extends Error {
  constructor(public kind: AnalyticsLoadErrorKind, message?: string) {
    super(message || kind)
  }
}

/**
 * Remote mode: reads through the password-protected `get_portfolio_analytics`
 * RPC (the table itself is not readable with the public key).
 * Local mode (no Supabase config, e.g. local dev): reads this browser's events.
 */
export async function loadPortfolioAnalyticsEvents(dashboardPassword?: string) {
  const supabase = getSupabaseConfig()
  if (!supabase) return readLocalEvents()

  if (!dashboardPassword) throw new AnalyticsLoadError("unauthorized")

  let response: Response
  try {
    response = await fetch(`${supabase.rpcBase}/get_portfolio_analytics`, {
      method: "POST",
      headers: {
        apikey: supabase.anonKey,
        Authorization: `Bearer ${supabase.anonKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ p_password: dashboardPassword, p_limit: maxStoredEvents }),
      cache: "no-store",
    })
  } catch {
    throw new AnalyticsLoadError("unreachable")
  }

  if (response.ok) {
    const rows = (await response.json()) as Record<string, unknown>[]
    return rows.map(mapSupabaseEvent)
  }

  const body = await response.text().catch(() => "")
  if (body.includes("invalid dashboard password")) throw new AnalyticsLoadError("unauthorized")
  throw new AnalyticsLoadError("misconfigured", `${response.status} ${body.slice(0, 200)}`)
}

export function hasRemoteAnalyticsStore() {
  return Boolean(getSupabaseConfig())
}
