"use client"

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react"
import { AnimatePresence, motion } from "framer-motion"
import Image from "next/image"
import Link from "next/link"
import { ArrowLeft, Eraser, ExternalLink, Github, PaintBucket, Pencil, RotateCcw, Undo2 } from "lucide-react"
import { Header } from "@/components/header"
import { Footer } from "@/components/footer"
import { useLanguage } from "@/lib/language-context"
import { assetPath } from "@/lib/asset-path"
import { DRAWINGS } from "./drawings"
import { analyzeCanvas, guessFor, type DrawingStats } from "./guesses"
import { body, display } from "./fonts"

/* ------------------------------------------------------------------ */
/* ZigZag brand: deep violet, pink / orange / turquoise, mint mascot   */
/* ------------------------------------------------------------------ */

const CHARCOAL = "#2C2A35"
const PINK = "#F54291"
const ORANGE = "#FF912D"
const TURQUOISE = "#40C4D4"
const VIOLET = "#8B6CEF"
const BRAND_GRADIENT = `linear-gradient(90deg, ${TURQUOISE}, ${PINK}, ${ORANGE})`
const CANVAS_SIZE = 360
const ROUND_SECONDS = 75

type Lang = "fr" | "en"

const PLAYERS = [
  { name: "Toi", nameEn: "You", color: PINK },
  { name: "Léa", nameEn: "Léa", color: TURQUOISE },
  { name: "Jean", nameEn: "Jean", color: ORANGE },
  { name: "Max", nameEn: "Max", color: VIOLET },
]

// Each round: the reference you draw, and who receives your drawing.
const ROUNDS = [
  { drawing: 0, guesser: 1 },
  { drawing: 1, guesser: 2 },
  { drawing: 2, guesser: 3 },
  { drawing: 3, guesser: 1 },
]

const MARKERS = [CHARCOAL, PINK, ORANGE, "#FFD54F", "#4CC38A", TURQUOISE, VIOLET, "#8B5A2B", "#E53950", "#ffffff"]

const mascot = (name: string) => assetPath(`/images/zigzag/mascot-${name}.webp`)

/* ------------------------------------------------------------------ */
/* Building blocks                                                     */
/* ------------------------------------------------------------------ */

/** White game card, like the panels of the ZigZag game. */
function Panel({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <div className={`rounded-3xl bg-white text-[#2C2A35] shadow-[0_12px_40px_rgba(20,8,40,0.35)] ${className}`}>{children}</div>
  )
}

/** Frosted glass card, like the ZigZag landing page. */
function Glass({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`rounded-3xl border border-white/10 bg-white/10 text-white backdrop-blur-md ${className}`}>{children}</div>
}

function Avatar({ index, size = 48, active = false }: { index: number; size?: number; active?: boolean }) {
  const player = PLAYERS[index]
  return (
    <motion.div
      animate={active ? { scale: [1, 1.1, 1] } : { scale: 1 }}
      transition={{ duration: 1.2, repeat: active ? Infinity : 0 }}
      className={`${display.className} relative flex items-center justify-center rounded-full font-extrabold text-white`}
      style={{
        width: size,
        height: size,
        fontSize: size * 0.42,
        background: `linear-gradient(135deg, ${player.color}, ${player.color}aa)`,
        boxShadow: active ? `0 0 0 3px #fff, 0 0 24px ${player.color}` : "0 0 0 2px rgba(255,255,255,0.35)",
      }}
    >
      {player.name[0]}
    </motion.div>
  )
}

/** The literal zigzag linking each step of a chain. */
function ZigzagLink({ color = PINK }: { color?: string }) {
  return (
    <svg viewBox="0 0 60 24" className="h-6 w-12 shrink-0 sm:w-16" aria-hidden="true">
      {/* the zigzag settles on the middle line, so the arrowhead points the same way as the stroke */}
      <path d="M2 12 L9 5 L16 19 L23 5 L30 19 L37 12 L56 12" fill="none" stroke={color} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M49 5 L57 12 L49 19" fill="none" stroke={color} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

function PrimaryButton({ children, onClick, className = "" }: { children: ReactNode; onClick: () => void; className?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`${display.className} inline-flex items-center justify-center gap-2 rounded-2xl px-7 py-3 text-lg font-extrabold text-white ring-2 ring-white/20 transition hover:-translate-y-1 ${className}`}
      style={{ background: `linear-gradient(90deg, ${PINK}, ${ORANGE})`, boxShadow: "0 10px 24px rgba(245,66,145,0.45)" }}
    >
      {children}
    </button>
  )
}

function ReferenceCanvas({ index, size }: { index: number; size: number }) {
  return (
    <canvas
      width={size * 2}
      height={size * 2}
      style={{ width: size, height: size }}
      className="block rounded-2xl"
      ref={(canvas) => {
        const ctx = canvas?.getContext("2d")
        if (!ctx || !canvas) return
        ctx.clearRect(0, 0, canvas.width, canvas.height)
        DRAWINGS[index].draw(ctx, canvas.width)
      }}
    />
  )
}

/* ------------------------------------------------------------------ */
/* Project content unlocked round after round                          */
/* ------------------------------------------------------------------ */

function RoundNote({ round, lang }: { round: number; lang: Lang }) {
  const fr = lang === "fr"
  const title = (text: string, color: string) => (
    <h3 className={`${display.className} mb-3 text-3xl font-extrabold`} style={{ color }}>
      {text}
    </h3>
  )
  if (round === 0)
    return (
      <>
        {title(fr ? "Le concept" : "The concept", PINK)}
        <p>
          {fr
            ? "ZigZag est un jeu multijoueur en ligne inspiré de Gartic Phone : une idée passe de joueur en joueur sous forme de dessins, de textes et de messages audio. Chacun interprète ce qu'il reçoit… et au fil des tours, le message de départ devient souvent complètement absurde. À la fin, on découvre toute la chaîne."
            : "ZigZag is an online multiplayer game inspired by Gartic Phone: an idea travels from player to player as drawings, text and audio messages. Everyone interprets what they receive… and round after round the original message often turns absurd. At the end, everyone discovers the full chain."}
        </p>
        <p className="mt-2 text-sm opacity-60">{fr ? "(Exactement ce qui vient d'arriver à ton dessin.)" : "(Exactly what just happened to your drawing.)"}</p>
      </>
    )
  if (round === 1)
    return (
      <>
        {title(fr ? "Sous le capot" : "Under the hood", TURQUOISE)}
        <div className="grid gap-2 sm:grid-cols-2">
          {[
            ["Frontend", "Next.js · React · TypeScript · Tailwind CSS"],
            [fr ? "Base de données" : "Database", "Supabase · PostgreSQL"],
            [fr ? "Connexion" : "Auth", "Supabase Auth · Google OAuth"],
            [fr ? "Temps réel" : "Real-time", "Supabase Realtime"],
          ].map(([label, value]) => (
            <div key={label} className="rounded-2xl bg-[#40C4D4]/10 px-3 py-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-[#2a9bab]">{label}</p>
              <p className="text-sm font-medium">{value}</p>
            </div>
          ))}
        </div>
        <p className="mt-3 text-sm opacity-75">
          {fr
            ? "Supabase gère la persistance, l'authentification et la synchronisation instantanée entre joueurs."
            : "Supabase handles persistence, authentication and instant sync between players."}
        </p>
      </>
    )
  if (round === 2)
    return (
      <>
        {title(fr ? "Ce qu'on peut y faire" : "What you can do", ORANGE)}
        <div className="grid gap-2 sm:grid-cols-2">
          {(fr
            ? [["Parties", "création, lobby, tours, actions attribuées"], ["Créativité", "dessin intégré, textes, messages vocaux"], ["Temps réel", "synchronisation, suivi de progression"], ["Résultats", "chaîne complète, galerie, connexion Google"]]
            : [["Games", "creation, lobby, rounds, assigned actions"], ["Creativity", "built-in drawing, text, voice messages"], ["Real-time", "sync, progress tracking"], ["Results", "full chain, gallery, Google login"]]
          ).map(([label, text]) => (
            <div key={label} className="rounded-2xl bg-[#FF912D]/10 px-3 py-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-[#e0761a]">{label}</p>
              <p className="text-sm">{text}</p>
            </div>
          ))}
        </div>
      </>
    )
  return (
    <>
      {title(fr ? "Présentation débloquée !" : "Presentation unlocked!", VIOLET)}
      <p>{fr ? "Dernière étape : la révélation de la chaîne, avec la présentation du projet et les liens." : "Last step: the chain reveal, with the project deck and links."}</p>
    </>
  )
}


/** The project deck and links: end of the game, and the "skip the game" summary. */
function ProjectDeck({ fr, onRestart }: { fr: boolean; onRestart: () => void }) {
  return (
      <Glass className="p-5 sm:p-6">
        <p className={`${display.className} mb-4 text-3xl font-extrabold`}>{fr ? "La présentation du projet" : "The project deck"}</p>
        <div className="aspect-video w-full overflow-hidden rounded-2xl border border-white/15">
          <iframe src="https://www.canva.com/design/DAG_cLuhVSw/synMzn4iF9134bSFYLI5dA/view?embed" className="h-full w-full" allowFullScreen title="ZigZag" />
        </div>
        <div className="mt-5 flex flex-wrap gap-3 text-sm font-semibold">
          <a
            href="https://github.com/jeanlisek/ZigZag"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 rounded-2xl px-5 py-2.5 text-white transition hover:-translate-y-0.5"
            style={{ background: `linear-gradient(90deg, ${PINK}, ${ORANGE})` }}
          >
            <Github className="h-4 w-4" />
            {fr ? "Code source" : "Source code"}
          </a>
          <a
            href="https://www.canva.com/design/DAG_cLuhVSw/synMzn4iF9134bSFYLI5dA/view"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 rounded-2xl border border-white/20 bg-white/10 px-5 py-2.5 transition hover:bg-white/20"
          >
            <ExternalLink className="h-4 w-4" />
            {fr ? "Ouvrir dans Canva" : "Open in Canva"}
          </a>
          <button type="button" onClick={onRestart} className="inline-flex items-center gap-2 rounded-2xl border border-white/20 bg-white/10 px-5 py-2.5 transition hover:bg-white/20">
            <RotateCcw className="h-4 w-4" />
            {fr ? "Rejouer" : "Play again"}
          </button>
        </div>
      </Glass>
  )
}

/* ------------------------------------------------------------------ */
/* Drawing board                                                       */
/* ------------------------------------------------------------------ */

function hexToRgba(hex: string) {
  const n = hex.replace("#", "")
  return [parseInt(n.slice(0, 2), 16), parseInt(n.slice(2, 4), 16), parseInt(n.slice(4, 6), 16), 255]
}

function floodFill(canvas: HTMLCanvasElement, sx: number, sy: number, color: string) {
  const ctx = canvas.getContext("2d")
  if (!ctx) return
  ctx.globalCompositeOperation = "source-over"
  const img = ctx.getImageData(0, 0, canvas.width, canvas.height)
  const d = img.data
  const at = (x: number, y: number) => (y * canvas.width + x) * 4
  const start = at(sx, sy)
  const target = [d[start], d[start + 1], d[start + 2], d[start + 3]]
  const fill = hexToRgba(color)
  const close = (i: number) =>
    Math.abs(d[i] - target[0]) + Math.abs(d[i + 1] - target[1]) + Math.abs(d[i + 2] - target[2]) + Math.abs(d[i + 3] - target[3]) < 60
  if (fill.every((v, k) => Math.abs(v - target[k]) < 4)) return
  const stack: [number, number][] = [[sx, sy]]
  while (stack.length) {
    const [x, y] = stack.pop()!
    if (x < 0 || y < 0 || x >= canvas.width || y >= canvas.height) continue
    const i = at(x, y)
    if (!close(i) || (d[i] === fill[0] && d[i + 1] === fill[1] && d[i + 2] === fill[2] && d[i + 3] === 255)) continue
    d[i] = fill[0]
    d[i + 1] = fill[1]
    d[i + 2] = fill[2]
    d[i + 3] = 255
    stack.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1])
  }
  ctx.putImageData(img, 0, 0)
}

type Submission = { dataUrl: string; stats: DrawingStats }

function DrawingBoard({ lang, onSubmit, secondsLeft }: { lang: Lang; onSubmit: (submission: Submission) => void; secondsLeft: number }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const drawing = useRef(false)
  const last = useRef({ x: 0, y: 0 })
  const history = useRef<ImageData[]>([])
  const [color, setColor] = useState(PINK)
  const [size, setSize] = useState(7)
  const [tool, setTool] = useState<"pen" | "fill" | "eraser">("pen")
  const fr = lang === "fr"

  const reset = useCallback(() => {
    const ctx = canvasRef.current?.getContext("2d")
    if (!ctx) return
    ctx.clearRect(0, 0, CANVAS_SIZE, CANVAS_SIZE)
    history.current = []
  }, [])

  useEffect(() => {
    reset()
  }, [reset])

  const snapshot = () => {
    const ctx = canvasRef.current?.getContext("2d")
    if (!ctx) return
    history.current.push(ctx.getImageData(0, 0, CANVAS_SIZE, CANVAS_SIZE))
    if (history.current.length > 25) history.current.shift()
  }

  const point = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = event.currentTarget.getBoundingClientRect()
    return {
      x: ((event.clientX - rect.left) / rect.width) * CANVAS_SIZE,
      y: ((event.clientY - rect.top) / rect.height) * CANVAS_SIZE,
    }
  }

  const onDown = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current
    if (!canvas) return
    snapshot()
    const p = point(event)
    if (tool === "fill") {
      floodFill(canvas, Math.floor(p.x), Math.floor(p.y), color)
      return
    }
    event.currentTarget.setPointerCapture(event.pointerId)
    drawing.current = true
    last.current = p
    const ctx = canvas.getContext("2d")!
    ctx.globalCompositeOperation = tool === "eraser" ? "destination-out" : "source-over"
    ctx.fillStyle = color
    ctx.beginPath()
    ctx.arc(p.x, p.y, (tool === "eraser" ? size * 2.5 : size) / 2, 0, Math.PI * 2)
    ctx.fill()
  }

  const onMove = (event: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawing.current) return
    const ctx = canvasRef.current?.getContext("2d")
    if (!ctx) return
    const p = point(event)
    ctx.globalCompositeOperation = tool === "eraser" ? "destination-out" : "source-over"
    ctx.strokeStyle = color
    ctx.lineWidth = tool === "eraser" ? size * 2.5 : size
    ctx.lineCap = "round"
    ctx.lineJoin = "round"
    ctx.beginPath()
    ctx.moveTo(last.current.x, last.current.y)
    const mid = { x: (last.current.x + p.x) / 2, y: (last.current.y + p.y) / 2 }
    ctx.quadraticCurveTo(last.current.x, last.current.y, mid.x, mid.y)
    ctx.lineTo(p.x, p.y)
    ctx.stroke()
    last.current = p
  }

  const undo = () => {
    const ctx = canvasRef.current?.getContext("2d")
    const previous = history.current.pop()
    if (ctx && previous) ctx.putImageData(previous, 0, 0)
  }

  const submit = useCallback(() => {
    const canvas = canvasRef.current
    if (canvas) onSubmit({ dataUrl: canvas.toDataURL("image/png"), stats: analyzeCanvas(canvas) })
  }, [onSubmit])

  useEffect(() => {
    if (secondsLeft === 0) submit()
  }, [secondsLeft, submit])

  const progress = secondsLeft / ROUND_SECONDS

  return (
    <div className="flex flex-col gap-4">
      {/* timer */}
      <div className="flex items-center gap-3">
        <div className="relative h-3 flex-1 overflow-hidden rounded-full bg-white/15">
          <motion.div
            className="absolute inset-y-0 left-0 rounded-full"
            style={{ background: progress > 0.3 ? BRAND_GRADIENT : "#ff4757" }}
            animate={{ width: `${progress * 100}%` }}
            transition={{ duration: 0.4 }}
          />
        </div>
        <span className={`${display.className} w-14 text-right text-2xl font-extrabold tabular-nums`} style={{ color: progress > 0.3 ? "#fff" : "#ff4757" }}>
          {secondsLeft}s
        </span>
      </div>

      <Panel className="p-3">
        <canvas
          ref={canvasRef}
          width={CANVAS_SIZE}
          height={CANVAS_SIZE}
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={() => (drawing.current = false)}
          onPointerCancel={() => (drawing.current = false)}
          className="block aspect-square w-full touch-none rounded-2xl"
          style={{
            cursor: tool === "fill" ? "cell" : "crosshair",
            backgroundColor: "#fbfaff",
            backgroundImage: "radial-gradient(rgba(75,65,126,0.16) 1.2px, transparent 1.2px)",
            backgroundSize: "18px 18px",
          }}
        />
      </Panel>

      <Glass className="flex flex-col gap-3 p-3">
        <div className="flex flex-wrap items-center gap-2">
          {MARKERS.map((c) => (
            <button
              key={c}
              type="button"
              aria-label={c}
              onClick={() => {
                setColor(c)
                if (tool === "eraser") setTool("pen")
              }}
              className="h-8 w-8 rounded-full transition-transform"
              style={{
                background: c,
                boxShadow: color === c && tool !== "eraser" ? `0 0 0 3px #2d1b4e, 0 0 0 5px #fff` : "inset 0 0 0 2px rgba(255,255,255,0.25)",
                transform: color === c && tool !== "eraser" ? "scale(1.12)" : "none",
              }}
            />
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2 text-sm">
          {[
            { id: "pen" as const, icon: <Pencil className="h-4 w-4" />, label: fr ? "Feutre" : "Marker" },
            { id: "fill" as const, icon: <PaintBucket className="h-4 w-4" />, label: fr ? "Seau" : "Fill" },
            { id: "eraser" as const, icon: <Eraser className="h-4 w-4" />, label: fr ? "Gomme" : "Eraser" },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTool(item.id)}
              className={`flex items-center gap-1.5 rounded-xl px-3 py-1.5 font-semibold transition ${tool === item.id ? "bg-white text-[#2d1b4e]" : "bg-white/10 text-white hover:bg-white/20"}`}
            >
              {item.icon}
              {item.label}
            </button>
          ))}
          <span className="mx-1 h-6 w-px bg-white/20" />
          {[4, 7, 12, 20].map((s) => (
            <button
              key={s}
              type="button"
              aria-label={`${s}px`}
              onClick={() => setSize(s)}
              className={`flex h-8 w-8 items-center justify-center rounded-full ${size === s ? "bg-white" : "bg-white/10 hover:bg-white/20"}`}
            >
              <span className="rounded-full" style={{ width: s / 1.4 + 2, height: s / 1.4 + 2, background: size === s ? "#2d1b4e" : "#fff" }} />
            </button>
          ))}
          <button type="button" onClick={undo} aria-label={fr ? "Annuler" : "Undo"} className="ml-auto rounded-xl bg-white/10 p-2 hover:bg-white/20">
            <Undo2 className="h-4 w-4" />
          </button>
          <button type="button" onClick={reset} aria-label={fr ? "Tout effacer" : "Clear"} className="rounded-xl bg-white/10 p-2 hover:bg-white/20">
            <RotateCcw className="h-4 w-4" />
          </button>
        </div>
      </Glass>

      <PrimaryButton onClick={submit} className="self-end">
        {fr ? "Passer le carnet →" : "Pass the sketchbook →"}
      </PrimaryButton>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */

type Phase = "lobby" | "draw" | "passing" | "guess" | "final" | "summary"
type Guess = { text: string; correct: boolean }

export default function ZigZagPage() {
  const { language } = useLanguage()
  const lang = language as Lang
  const fr = lang === "fr"
  const [phase, setPhase] = useState<Phase>("lobby")
  const [round, setRound] = useState(0)
  const [drawings, setDrawings] = useState<string[]>([])
  const [guesses, setGuesses] = useState<Guess[]>([])
  const [secondsLeft, setSecondsLeft] = useState(ROUND_SECONDS)
  const [showEasterEgg, setShowEasterEgg] = useState(false)

  const current = ROUNDS[round]
  const reference = DRAWINGS[current.drawing]
  const guesser = PLAYERS[current.guesser]
  const guess = guesses[round]

  useEffect(() => {
    if (phase !== "draw") return
    const id = window.setInterval(() => setSecondsLeft((s) => Math.max(0, s - 1)), 1000)
    return () => window.clearInterval(id)
  }, [phase, round])

  const startRound = (index: number) => {
    setRound(index)
    setSecondsLeft(ROUND_SECONDS)
    setPhase("draw")
  }

  const handleSubmit = useCallback(
    ({ dataUrl, stats }: Submission) => {
      const ref = DRAWINGS[ROUNDS[round].drawing]
      setDrawings((list) => {
        const next = [...list]
        next[round] = dataUrl
        return next
      })
      setGuesses((list) => {
        const next = [...list]
        next[round] = guessFor(ref, stats, lang)
        return next
      })
      setPhase("passing")
      window.setTimeout(() => setPhase("guess"), 2200)
    },
    [round, lang],
  )

  const restart = () => {
    setDrawings([])
    setGuesses([])
    setRound(0)
    setPhase("lobby")
  }

  return (
    <div className={`${display.variable} ${body.variable} min-h-screen bg-[#2d1b4e]`}>
      <Header />

      <main
        className={`${body.className} relative overflow-hidden px-4 pb-16 pt-24 text-white`}
        style={{ background: "linear-gradient(135deg, #2d1b4e 0%, #4b417e 100%)" }}
      >
        {/* zigzag pattern + brand glows, as on the ZigZag landing page */}
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            backgroundImage:
              "url(\"data:image/svg+xml,%3Csvg width='40' height='40' viewBox='0 0 40 40' xmlns='http://www.w3.org/2000/svg'%3E%3Cg fill='%23ffffff' fill-opacity='0.05' fill-rule='evenodd'%3E%3Cpath d='M0 40L40 0H20L0 20M40 40V20L20 40'/%3E%3C/g%3E%3C/svg%3E\")",
          }}
        />
        <div className="pointer-events-none absolute -left-40 -top-40 h-[600px] w-[600px] rounded-full bg-[#f54291]/15 blur-[120px]" />
        <div className="pointer-events-none absolute -bottom-40 -right-40 h-[500px] w-[500px] rounded-full bg-[#ff912d]/15 blur-[100px]" />

        <div className="relative mx-auto max-w-5xl">
          <Link href="/" className="mb-6 inline-flex items-center gap-2 text-sm text-white/70 transition hover:text-white">
            <ArrowLeft className="h-4 w-4" />
            {fr ? "Accueil" : "Home"}
          </Link>

          {/* Title block */}
          <div className="mb-8 flex flex-col items-start gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div className="flex items-center gap-4">
              <button type="button" aria-label="ZigZag insight" onClick={() => setShowEasterEgg(true)}>
                <Image src={assetPath("/images/zigzag-logo.webp")} alt="ZigZag" width={64} height={64} className="h-16 w-16 rounded-2xl shadow-lg" />
              </button>
              <div>
                <h1 className={`${display.className} text-6xl font-extrabold leading-none sm:text-7xl`}>ZigZag</h1>
                <svg viewBox="0 0 220 16" className="mt-2 h-4 w-56" aria-hidden="true">
                  <defs>
                    <linearGradient id="zz-line" x1="0" x2="1">
                      <stop offset="0" stopColor={TURQUOISE} />
                      <stop offset="0.5" stopColor={PINK} />
                      <stop offset="1" stopColor={ORANGE} />
                    </linearGradient>
                  </defs>
                  <path d="M2 12 L22 4 L42 12 L62 4 L82 12 L102 4 L122 12 L142 4 L162 12 L182 4 L202 12 L218 6" fill="none" stroke="url(#zz-line)" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </div>
            </div>
            <p className="max-w-sm text-base leading-relaxed text-white/80">
              {fr
                ? "Le jeu du téléphone… en dessins. Dessine, passe le carnet, et regarde ton idée se déformer de joueur en joueur."
                : "Telephone… with drawings. Draw, pass the sketchbook, and watch your idea get twisted from player to player."}
            </p>
          </div>

          {/* Players strip */}
          <Glass className="mb-8 flex items-center gap-4 px-4 py-3">
            {PLAYERS.map((player, i) => (
              <div key={player.name} className="flex flex-col items-center gap-1">
                <Avatar
                  index={i}
                  size={40}
                  active={(phase === "draw" && i === 0) || ((phase === "passing" || phase === "guess") && i === current.guesser)}
                />
                <span className="text-xs font-semibold text-white/80">{fr ? player.name : player.nameEn}</span>
              </div>
            ))}
            {phase !== "final" && phase !== "summary" && (
              <button
                type="button"
                onClick={() => setPhase("summary")}
                className={`${phase === "lobby" ? "ml-auto" : "order-last ml-3"} rounded-2xl border border-white/25 bg-white/10 px-3 py-1.5 text-xs font-semibold text-white/90 transition hover:bg-white/20`}
              >
                {fr ? "Passer le jeu →" : "Skip the game →"}
              </button>
            )}
            {phase !== "lobby" && phase !== "final" && phase !== "summary" && (
              <div className="ml-auto flex items-center gap-2">
                {ROUNDS.map((_, i) => (
                  <span
                    key={i}
                    className="h-2.5 rounded-full transition-all"
                    style={{ width: i === round ? 28 : 10, background: i < round ? TURQUOISE : i === round ? PINK : "rgba(255,255,255,0.2)" }}
                  />
                ))}
                <span className={`${display.className} ml-2 text-xl font-extrabold`}>
                  {round + 1}/{ROUNDS.length}
                </span>
              </div>
            )}
          </Glass>

          <AnimatePresence mode="wait">
            {/* LOBBY */}
            {phase === "lobby" && (
              <motion.div key="lobby" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }} className="grid items-center gap-8 md:grid-cols-[1.25fr_1fr]">
                <Glass className="p-6 sm:p-8">
                  <p className={`${display.className} mb-3 text-3xl font-extrabold`}>{fr ? "Salon de jeu" : "Game lobby"}</p>
                  <p className="mb-5 leading-relaxed text-white/85">
                    {fr
                      ? "4 joueurs, 4 manches. À chaque manche tu reçois un modèle à dessiner, puis tu passes le carnet. Le joueur suivant devine ce que tu as dessiné… sans voir le modèle."
                      : "4 players, 4 rounds. Each round you get something to draw, then pass the sketchbook. The next player guesses what you drew… without seeing the original."}
                  </p>
                  <div className="mb-6 grid gap-2 text-sm sm:grid-cols-3">
                    {[
                      { label: fr ? "Dessine" : "Draw", text: fr ? `${ROUND_SECONDS} s par dessin` : `${ROUND_SECONDS} s per drawing`, color: PINK },
                      { label: fr ? "Déforme" : "Twist", text: fr ? "chacun interprète" : "everyone interprets", color: ORANGE },
                      { label: fr ? "Révèle" : "Reveal", text: fr ? "la chaîne complète" : "the full chain", color: TURQUOISE },
                    ].map((step) => (
                      <div key={step.label} className="rounded-2xl bg-white/10 px-3 py-2">
                        <p className={`${display.className} text-lg font-extrabold`} style={{ color: step.color }}>{step.label}</p>
                        <p className="text-white/75">{step.text}</p>
                      </div>
                    ))}
                  </div>
                  <PrimaryButton onClick={() => startRound(0)}>{fr ? "Lancer la partie !" : "Start the game!"}</PrimaryButton>
                </Glass>
                <div className="relative flex justify-center">
                  <div className="absolute inset-10 rounded-full bg-[#40C4D4]/25 blur-3xl" />
                  <motion.img
                    src={mascot("hello")}
                    alt={fr ? "Mascotte ZigZag" : "ZigZag mascot"}
                    className="relative w-64 drop-shadow-[0_20px_40px_rgba(0,0,0,0.45)]"
                    animate={{ y: [0, -12, 0], rotate: [-2, 2, -2] }}
                    transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
                  />
                </div>
              </motion.div>
            )}

            {/* DRAW */}
            {phase === "draw" && (
              <motion.div key={`draw-${round}`} initial={{ opacity: 0, x: 40 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -60, rotate: -3 }} className="grid gap-8 md:grid-cols-[1fr_1.4fr]">
                <div className="flex flex-col gap-5">
                  <Glass className="p-5">
                    <p className="text-sm font-semibold uppercase tracking-wider text-white/60">{fr ? "Ta mission" : "Your mission"}</p>
                    <p className={`${display.className} text-4xl font-extrabold`}>
                      {fr ? "Dessine " : "Draw "}
                      <span style={{ background: BRAND_GRADIENT, WebkitBackgroundClip: "text", backgroundClip: "text", color: "transparent" }}>
                        {fr ? `« ${reference.name.toLowerCase()} »` : `“${reference.nameEn.toLowerCase()}”`}
                      </span>
                    </p>
                  </Glass>
                  <Panel className="relative p-4">
                    <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-[#4b417e]/70">
                      {fr ? "Modèle (Léa, Jean et Max ne le verront pas)" : "Reference (Léa, Jean and Max won't see it)"}
                    </p>
                    <div className="flex justify-center">
                      <ReferenceCanvas index={current.drawing} size={220} />
                    </div>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={mascot("draw")} alt="" aria-hidden="true" className="absolute -bottom-6 -right-6 w-24 drop-shadow-xl" />
                  </Panel>
                  <p className="text-sm text-white/65">
                    {fr ? `Ensuite, le carnet part chez ${guesser.name}…` : `Then the sketchbook goes to ${guesser.nameEn}…`}
                  </p>
                </div>
                <DrawingBoard lang={lang} onSubmit={handleSubmit} secondsLeft={secondsLeft} />
              </motion.div>
            )}

            {/* PASSING */}
            {phase === "passing" && (
              <motion.div key={`pass-${round}`} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="flex min-h-[420px] flex-col items-center justify-center gap-6">
                <motion.div initial={{ x: -240, rotate: -18, scale: 0.9 }} animate={{ x: 0, rotate: 4, scale: 1 }} transition={{ type: "spring", stiffness: 60, damping: 12 }}>
                  <Panel className="p-2">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={drawings[round]} alt="" className="h-48 w-48 rounded-2xl bg-[#fbfaff]" />
                  </Panel>
                </motion.div>
                <div className="flex items-center gap-3 text-lg">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={mascot("think")} alt="" aria-hidden="true" className="w-16" />
                  <Avatar index={current.guesser} size={36} active />
                  <span>
                    {fr ? `${guesser.name} regarde ton dessin` : `${guesser.nameEn} is looking at your drawing`}
                    <motion.span animate={{ opacity: [0, 1, 0] }} transition={{ duration: 1.2, repeat: Infinity }}>…</motion.span>
                  </span>
                </div>
              </motion.div>
            )}

            {/* GUESS + unlocked note */}
            {phase === "guess" && guess && (
              <motion.div key={`guess-${round}`} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, y: -20 }} className="grid gap-8 md:grid-cols-2">
                <div className="flex flex-col items-center gap-5">
                  <Panel className="-rotate-2 p-2">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={drawings[round]} alt="" className="h-56 w-56 rounded-2xl bg-[#fbfaff]" />
                  </Panel>
                  <motion.div initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: "spring", stiffness: 160, damping: 12, delay: 0.15 }} className="flex items-end gap-3">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={mascot(guess.correct ? "reveal" : "lol")} alt="" aria-hidden="true" className="w-20" />
                    <div className="rounded-3xl rounded-bl-md bg-white px-5 py-3 text-[#2C2A35] shadow-xl">
                      <p className="text-xs font-semibold uppercase tracking-wide" style={{ color: guesser.color }}>
                        {fr ? `${guesser.name} a compris :` : `${guesser.nameEn} thinks it's:`}
                      </p>
                      <p className={`${display.className} text-2xl font-extrabold`}>« {guess.text} »</p>
                    </div>
                  </motion.div>
                  <p className="text-center text-sm text-white/65">
                    {guess.correct
                      ? fr ? "Bien vu ! Pour une fois, le message n'a pas zigzagué." : "Nailed it! For once, the message didn't zigzag."
                      : fr ? `(c'était « ${reference.name.toLowerCase()} »… le message a déjà zigzagué)` : `(it was “${reference.nameEn.toLowerCase()}”… the message already zigzagged)`}
                  </p>
                </div>

                <motion.div initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.5, type: "spring", stiffness: 80, damping: 14 }}>
                  <Panel className="p-6 leading-relaxed">
                    <p className="mb-1 text-xs font-semibold uppercase tracking-widest text-[#4b417e]/60">
                      {fr ? "Débloqué" : "Unlocked"} · {round + 1}/{ROUNDS.length}
                    </p>
                    <RoundNote round={round} lang={lang} />
                    <PrimaryButton onClick={() => (round < ROUNDS.length - 1 ? startRound(round + 1) : setPhase("final"))} className="mt-6">
                      {round < ROUNDS.length - 1 ? (fr ? "Manche suivante →" : "Next round →") : fr ? "Révéler la chaîne ✦" : "Reveal the chain ✦"}
                    </PrimaryButton>
                  </Panel>
                </motion.div>
              </motion.div>
            )}

            {/* FINAL: the chain reveal */}
            {phase === "final" && (
              <motion.div key="final" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex flex-col gap-10">
                <div className="flex items-center justify-center gap-4">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={mascot("reveal")} alt="" aria-hidden="true" className="w-24" />
                  <h2 className={`${display.className} text-center text-5xl font-extrabold`}>{fr ? "La révélation" : "The reveal"}</h2>
                </div>
                <div className="flex flex-col gap-5">
                  {ROUNDS.map((r, i) => (
                    <motion.div
                      key={i}
                      initial={{ opacity: 0, x: i % 2 ? 60 : -60 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: i * 0.35 }}
                      className="flex items-center gap-2 overflow-x-auto pb-2 sm:gap-3"
                    >
                      <Panel className="shrink-0 p-1.5">
                        <ReferenceCanvas index={r.drawing} size={104} />
                      </Panel>
                      <ZigzagLink color={PINK} />
                      <Panel className="shrink-0 p-1.5">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={drawings[i]} alt="" className="h-[104px] w-[104px] rounded-2xl bg-[#fbfaff]" />
                      </Panel>
                      <ZigzagLink color={PLAYERS[r.guesser].color} />
                      <Glass className="w-48 shrink-0 px-4 py-3 sm:w-60">
                        <p className="text-xs font-semibold" style={{ color: PLAYERS[r.guesser].color }}>
                          {fr ? PLAYERS[r.guesser].name : PLAYERS[r.guesser].nameEn}
                        </p>
                        <p className={`${display.className} text-lg font-extrabold leading-tight`}>« {guesses[i]?.text} »</p>
                      </Glass>
                    </motion.div>
                  ))}
                </div>

                <ProjectDeck fr={fr} onRestart={restart} />
              </motion.div>
            )}
            {/* SUMMARY: everything about the project on one page, no game */}
            {phase === "summary" && (
              <motion.div key="summary" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="flex flex-col gap-6">
                <div className="flex items-center justify-center gap-4">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={mascot("reveal")} alt="" aria-hidden="true" className="w-20" />
                  <h2 className={`${display.className} text-center text-4xl font-extrabold sm:text-5xl`}>{fr ? "Le projet en bref" : "The project at a glance"}</h2>
                </div>
                <div className="grid gap-5 md:grid-cols-3">
                  {[0, 1, 2].map((i) => (
                    <Panel key={i} className="p-5 text-[#2d1b4e] sm:p-6">
                      <RoundNote round={i} lang={lang} />
                    </Panel>
                  ))}
                </div>
                <ProjectDeck fr={fr} onRestart={restart} />
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </main>

      <AnimatePresence>
        {showEasterEgg && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm"
            onClick={() => setShowEasterEgg(false)}
          >
            <motion.div
              initial={{ scale: 0.95, y: 12 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.95, y: 12 }}
              className={`${body.className} relative max-w-md rounded-3xl bg-white p-5 pr-28 text-sm text-[#2C2A35] shadow-2xl`}
              onClick={(event) => event.stopPropagation()}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={assetPath("/images/easter-eggs/personnage-easteregg.webp")} alt="" aria-hidden="true" className="pointer-events-none absolute bottom-full right-3 z-10 w-36 translate-y-[15px]" />
              <h3 className={`${display.className} mb-2 text-2xl font-extrabold`}>Easter egg - ZigZag</h3>
              <div className="space-y-2 leading-relaxed">
                <p><strong>{fr ? "Direction artistique :" : "Art direction:"}</strong> {fr ? "celle de ZigZag : violet profond, rose/orange/turquoise, cartes blanches et verre dépoli, motif zigzag, mascottes officielles du jeu." : "ZigZag's own: deep violet, pink/orange/turquoise, white and frosted cards, zigzag pattern, the game's official mascots."}</p>
                <p><strong>{fr ? "Les devinettes :" : "The guesses:"}</strong> {fr ? "pas d'IA ici : ton dessin est analysé dans le navigateur (part de la page couverte, couleur dominante, nombre de couleurs, forme) et la réponse est tirée d'une banque qui correspond à ces indices. Dessine en orange et Léa pensera à un renard… ou devinera juste." : "no AI here: your drawing is analysed in the browser (coverage, dominant colour, number of colours, shape) and the answer is picked from a bank matching those clues. Draw in orange and Léa will think of a fox… or get it right."}</p>
                <p><strong>{fr ? "Dessin :" : "Drawing:"}</strong> {fr ? "Canvas 2D avec Pointer Events (souris + tactile), lissage, seau `floodFill` avec tolérance, gomme et historique pour annuler." : "Canvas 2D with Pointer Events (mouse + touch), smoothing, tolerant `floodFill` bucket, eraser and undo history."}</p>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <Footer />
    </div>
  )
}
