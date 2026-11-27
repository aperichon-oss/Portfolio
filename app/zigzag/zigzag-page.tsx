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
import { caveat, patrickHand } from "./fonts"

/* ------------------------------------------------------------------ */
/* Art direction: a sketchbook passed from hand to hand                */
/* ------------------------------------------------------------------ */

const INK = "#2b2540"
const PAPER = "#fbf6ea"
const CANVAS_SIZE = 360
const ROUND_SECONDS = 75

type Lang = "fr" | "en"

const PLAYERS = [
  { name: "Toi", nameEn: "You", color: "#9333ea" },
  { name: "Léa", nameEn: "Léa", color: "#ec4899" },
  { name: "Jean", nameEn: "Jean", color: "#06b6d4" },
  { name: "Max", nameEn: "Max", color: "#f59e0b" },
]

// Each round: what you draw, who receives it, and how they (mis)read it.
const ROUNDS = [
  {
    drawing: 0,
    guesser: 1,
    guesses: {
      fr: ["un renard qui fait du yoga", "un hamster qui a vu un fantôme", "mon chat le lundi matin"],
      en: ["a fox doing yoga", "a hamster that just saw a ghost", "my cat on a Monday morning"],
    },
  },
  {
    drawing: 2,
    guesser: 2,
    guesses: {
      fr: ["un pont vers les vacances", "une tranche de gâteau géante", "le logo d'une banque trop joyeuse"],
      en: ["a bridge to the holidays", "a giant slice of cake", "the logo of an overly happy bank"],
    },
  },
  {
    drawing: 5,
    guesser: 3,
    guesses: {
      fr: ["deux croissants amoureux", "un nœud papillon en colère", "une chauve-souris qui se maquille"],
      en: ["two croissants in love", "an angry bow tie", "a bat putting on make-up"],
    },
  },
  {
    drawing: 4,
    guesser: 1,
    guesses: {
      fr: ["une fusée à la vanille", "un micro pour karaoké sucré", "la tour Eiffel version dessert"],
      en: ["a vanilla rocket", "a sweet karaoke microphone", "the Eiffel Tower, dessert edition"],
    },
  },
]

const MARKERS = ["#2b2540", "#ec4899", "#9333ea", "#06b6d4", "#22c55e", "#facc15", "#f97316", "#ef4444", "#8b5a2b", "#ffffff"]

/* ------------------------------------------------------------------ */
/* Small visual building blocks                                        */
/* ------------------------------------------------------------------ */

function WobbleDefs() {
  return (
    <svg width="0" height="0" className="absolute" aria-hidden="true">
      <filter id="zz-wobble">
        <feTurbulence type="fractalNoise" baseFrequency="0.02" numOctaves="2" seed="3" />
        <feDisplacementMap in="SourceGraphic" scale="3" />
      </filter>
    </svg>
  )
}

/** A paper card with a hand-drawn (wobbly) outline. */
function Sketch({ children, className = "", rotate = 0, color = INK }: { children: ReactNode; className?: string; rotate?: number; color?: string }) {
  return (
    <div className={`relative ${className}`} style={{ transform: `rotate(${rotate}deg)` }}>
      <div className="absolute inset-0 rounded-[14px]" style={{ background: PAPER, boxShadow: "3px 5px 0 rgba(43,37,64,0.18)" }} />
      <div className="pointer-events-none absolute inset-0 rounded-[14px] border-[2.5px]" style={{ borderColor: color, filter: "url(#zz-wobble)" }} />
      <div className="relative">{children}</div>
    </div>
  )
}

function Tape({ className = "", color = "#f9a8d4", rotate = -6 }: { className?: string; color?: string; rotate?: number }) {
  return (
    <span
      className={`pointer-events-none absolute z-10 h-6 w-20 opacity-80 ${className}`}
      style={{ background: color, transform: `rotate(${rotate}deg)`, maskImage: "linear-gradient(90deg, transparent 0 3px, #000 3px calc(100% - 3px), transparent calc(100% - 3px))" }}
    />
  )
}

function Avatar({ index, size = 48, active = false }: { index: number; size?: number; active?: boolean }) {
  const player = PLAYERS[index]
  return (
    <motion.div
      animate={active ? { scale: [1, 1.08, 1] } : { scale: 1 }}
      transition={{ duration: 1.2, repeat: active ? Infinity : 0 }}
      className="relative flex items-center justify-center rounded-full font-bold text-white"
      style={{ width: size, height: size, background: player.color, boxShadow: `0 0 0 3px ${PAPER}, 0 0 0 5px ${INK}` }}
    >
      <span className={caveat.className} style={{ fontSize: size * 0.5 }}>
        {player.name[0]}
      </span>
    </motion.div>
  )
}

/** The literal zigzag that links each step of a chain. */
function ZigzagLink({ color = INK }: { color?: string }) {
  return (
    <svg viewBox="0 0 60 24" className="h-6 w-12 shrink-0 sm:w-16" aria-hidden="true">
      <path d="M2 12 L12 4 L22 20 L32 4 L42 20 L52 8" fill="none" stroke={color} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M48 4 L56 8 L50 14" fill="none" stroke={color} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

/* ------------------------------------------------------------------ */
/* Project content unlocked round after round                          */
/* ------------------------------------------------------------------ */

function RoundNote({ round, lang }: { round: number; lang: Lang }) {
  const fr = lang === "fr"
  if (round === 0)
    return (
      <>
        <h3 className="mb-2 text-3xl font-bold" style={{ color: "#9333ea" }}>{fr ? "Le concept" : "The concept"}</h3>
        <p>
          {fr
            ? "ZigZag est un jeu multijoueur en ligne inspiré de Gartic Phone : une idée passe de joueur en joueur sous forme de dessins, de textes et de messages audio. Chacun interprète ce qu'il reçoit… et au fil des tours, le message de départ devient souvent complètement absurde. À la fin, on découvre toute la chaîne."
            : "ZigZag is an online multiplayer game inspired by Gartic Phone: an idea travels from player to player as drawings, text and audio messages. Everyone interprets what they receive… and round after round the original message often turns absurd. At the end, everyone discovers the full chain."}
        </p>
        <p className="mt-2 opacity-70">{fr ? "(Exactement ce qui vient d'arriver à ton dessin.)" : "(Exactly what just happened to your drawing.)"}</p>
      </>
    )
  if (round === 1)
    return (
      <>
        <h3 className="mb-2 text-3xl font-bold" style={{ color: "#06b6d4" }}>{fr ? "Sous le capot" : "Under the hood"}</h3>
        <ul className="space-y-1.5">
          <li><b>Frontend</b> — Next.js, React, TypeScript, Tailwind CSS</li>
          <li><b>{fr ? "Base de données" : "Database"}</b> — Supabase, PostgreSQL</li>
          <li><b>{fr ? "Connexion" : "Auth"}</b> — Supabase Auth, Google OAuth</li>
          <li><b>{fr ? "Temps réel" : "Real-time"}</b> — Supabase Realtime</li>
        </ul>
        <p className="mt-2 opacity-80">
          {fr
            ? "Supabase gère la persistance, l'authentification et la synchronisation instantanée entre joueurs."
            : "Supabase handles persistence, authentication and instant sync between players."}
        </p>
      </>
    )
  if (round === 2)
    return (
      <>
        <h3 className="mb-2 text-3xl font-bold" style={{ color: "#ec4899" }}>{fr ? "Ce qu'on peut y faire" : "What you can do"}</h3>
        <div className="grid gap-x-6 gap-y-2 sm:grid-cols-2">
          {(fr
            ? [["Parties", "création, lobby, tours, actions attribuées"], ["Créativité", "dessin intégré, textes, messages vocaux"], ["Temps réel", "synchronisation, suivi de progression"], ["Résultats", "chaîne complète, galerie, connexion Google"]]
            : [["Games", "creation, lobby, rounds, assigned actions"], ["Creativity", "built-in drawing, text, voice messages"], ["Real-time", "sync, progress tracking"], ["Results", "full chain, gallery, Google login"]]
          ).map(([title, text]) => (
            <p key={title}>
              <b>{title}</b> — {text}
            </p>
          ))}
        </div>
      </>
    )
  return (
    <>
      <h3 className="mb-2 text-3xl font-bold" style={{ color: "#f59e0b" }}>{fr ? "Présentation débloquée !" : "Presentation unlocked!"}</h3>
      <p>{fr ? "Dernière étape : la révélation de la chaîne, avec la présentation du projet et les liens." : "Last step: the chain reveal, with the project deck and links."}</p>
    </>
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
  const img = ctx.getImageData(0, 0, canvas.width, canvas.height)
  const d = img.data
  const at = (x: number, y: number) => (y * canvas.width + x) * 4
  const start = at(sx, sy)
  const target = [d[start], d[start + 1], d[start + 2], d[start + 3]]
  const fill = hexToRgba(color)
  const close = (i: number) =>
    Math.abs(d[i] - target[0]) + Math.abs(d[i + 1] - target[1]) + Math.abs(d[i + 2] - target[2]) + Math.abs(d[i + 3] - target[3]) < 60
  ctx.globalCompositeOperation = "source-over"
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

function DrawingBoard({ lang, onSubmit, secondsLeft }: { lang: Lang; onSubmit: (dataUrl: string) => void; secondsLeft: number }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const drawing = useRef(false)
  const last = useRef({ x: 0, y: 0 })
  const history = useRef<ImageData[]>([])
  const [color, setColor] = useState(MARKERS[1])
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
    // slight smoothing for a marker feel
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
    if (canvas) onSubmit(canvas.toDataURL("image/png"))
  }, [onSubmit])

  // time's up -> the sketchbook leaves your hands
  useEffect(() => {
    if (secondsLeft === 0) submit()
  }, [secondsLeft, submit])

  const progress = secondsLeft / ROUND_SECONDS

  return (
    <div className="flex flex-col gap-4">
      {/* timer: a pencil line that shrinks */}
      <div className="flex items-center gap-3">
        <div className="relative h-3 flex-1 overflow-hidden rounded-full" style={{ background: "rgba(43,37,64,0.12)" }}>
          <motion.div
            className="absolute inset-y-0 left-0 rounded-full"
            style={{ background: progress > 0.3 ? "#9333ea" : "#ef4444" }}
            animate={{ width: `${progress * 100}%` }}
            transition={{ duration: 0.4 }}
          />
        </div>
        <span className={`${caveat.className} w-12 text-right text-2xl font-bold tabular-nums`} style={{ color: progress > 0.3 ? INK : "#ef4444" }}>
          {secondsLeft}s
        </span>
      </div>

      <Sketch rotate={-0.6}>
        <div className="p-3">
          <canvas
            ref={canvasRef}
            width={CANVAS_SIZE}
            height={CANVAS_SIZE}
            onPointerDown={onDown}
            onPointerMove={onMove}
            onPointerUp={() => (drawing.current = false)}
            onPointerCancel={() => (drawing.current = false)}
            className="block aspect-square w-full touch-none rounded-lg"
            style={{
              cursor: tool === "fill" ? "cell" : "crosshair",
              backgroundImage: "radial-gradient(rgba(43,37,64,0.13) 1px, transparent 1px)",
              backgroundSize: "18px 18px",
            }}
          />
        </div>
      </Sketch>

      {/* marker caps */}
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
            className="h-9 w-7 rounded-t-full rounded-b-md transition-transform"
            style={{
              background: c,
              border: `2px solid ${INK}`,
              transform: color === c && tool !== "eraser" ? "translateY(-6px) rotate(-6deg)" : "none",
            }}
          />
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {[
          { id: "pen" as const, icon: <Pencil className="h-4 w-4" />, label: fr ? "Feutre" : "Marker" },
          { id: "fill" as const, icon: <PaintBucket className="h-4 w-4" />, label: fr ? "Seau" : "Fill" },
          { id: "eraser" as const, icon: <Eraser className="h-4 w-4" />, label: fr ? "Gomme" : "Eraser" },
        ].map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTool(item.id)}
            className={`${patrickHand.className} flex items-center gap-1.5 rounded-full border-2 px-3 py-1 text-base transition`}
            style={{ borderColor: INK, background: tool === item.id ? INK : "transparent", color: tool === item.id ? PAPER : INK }}
          >
            {item.icon}
            {item.label}
          </button>
        ))}
        <span className="mx-1 h-6 w-px" style={{ background: "rgba(43,37,64,0.25)" }} />
        {[4, 7, 12, 20].map((s) => (
          <button
            key={s}
            type="button"
            aria-label={`${s}px`}
            onClick={() => setSize(s)}
            className="flex h-8 w-8 items-center justify-center rounded-full border-2"
            style={{ borderColor: size === s ? "#9333ea" : "rgba(43,37,64,0.25)" }}
          >
            <span className="rounded-full" style={{ width: s / 1.4 + 2, height: s / 1.4 + 2, background: INK }} />
          </button>
        ))}
        <button type="button" onClick={undo} aria-label={fr ? "Annuler" : "Undo"} className="ml-auto rounded-full border-2 p-1.5" style={{ borderColor: INK }}>
          <Undo2 className="h-4 w-4" />
        </button>
        <button type="button" onClick={reset} aria-label={fr ? "Tout effacer" : "Clear"} className="rounded-full border-2 p-1.5" style={{ borderColor: INK }}>
          <RotateCcw className="h-4 w-4" />
        </button>
      </div>

      <button
        type="button"
        onClick={submit}
        className={`${caveat.className} self-end rounded-full px-6 py-2 text-2xl font-bold text-white transition hover:-translate-y-0.5`}
        style={{ background: "#9333ea", boxShadow: `3px 4px 0 ${INK}` }}
      >
        {fr ? "Passer le carnet →" : "Pass the sketchbook →"}
      </button>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */

type Phase = "lobby" | "draw" | "passing" | "guess" | "final"

export default function ZigZagPage() {
  const { language } = useLanguage()
  const lang = language as Lang
  const fr = lang === "fr"
  const [phase, setPhase] = useState<Phase>("lobby")
  const [round, setRound] = useState(0)
  const [drawings, setDrawings] = useState<string[]>([])
  const [guessIndex, setGuessIndex] = useState<number[]>([])
  const [secondsLeft, setSecondsLeft] = useState(ROUND_SECONDS)
  const [showEasterEgg, setShowEasterEgg] = useState(false)

  const current = ROUNDS[round]
  const reference = DRAWINGS[current.drawing]
  const guesser = PLAYERS[current.guesser]

  // countdown while drawing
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
    (dataUrl: string) => {
      setDrawings((list) => {
        const next = [...list]
        next[round] = dataUrl
        return next
      })
      setGuessIndex((list) => {
        const next = [...list]
        next[round] = Math.floor(Math.random() * 3)
        return next
      })
      setPhase("passing")
      window.setTimeout(() => setPhase("guess"), 2200)
    },
    [round],
  )

  const restart = () => {
    setDrawings([])
    setGuessIndex([])
    setRound(0)
    setPhase("lobby")
  }

  const guessText = (r: number) => ROUNDS[r].guesses[lang][guessIndex[r] ?? 0]

  return (
    <div className={`min-h-screen ${caveat.variable} ${patrickHand.variable}`} style={{ background: "#f3ecdc" }}>
      <WobbleDefs />
      <Header />

      <main
        className={`${patrickHand.className} relative px-4 pb-16 pt-24`}
        style={{
          color: INK,
          backgroundImage:
            "linear-gradient(rgba(147,51,234,0.07) 1px, transparent 1px), linear-gradient(90deg, rgba(147,51,234,0.07) 1px, transparent 1px)",
          backgroundSize: "28px 28px",
        }}
      >
        <div className="mx-auto max-w-5xl">
          <Link href="/" className="mb-6 inline-flex items-center gap-2 text-lg opacity-70 transition hover:opacity-100">
            <ArrowLeft className="h-4 w-4" />
            {fr ? "Accueil" : "Home"}
          </Link>

          {/* Title block */}
          <div className="mb-10 flex flex-col items-start gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div className="relative">
              <button type="button" aria-label="ZigZag insight" onClick={() => setShowEasterEgg(true)} className="absolute -left-2 -top-3 z-10">
                <Image src={assetPath("/images/zigzag-logo.webp")} alt="ZigZag" width={44} height={44} className="h-11 w-11 rotate-[-8deg] rounded-full" />
              </button>
              <h1 className={`${caveat.className} pl-12 text-7xl font-bold leading-none sm:text-8xl`}>
                Zig<span style={{ color: "#ec4899" }}>Zag</span>
              </h1>
              <svg viewBox="0 0 300 20" className="mt-1 h-4 w-72" aria-hidden="true">
                <path d="M4 12 Q 40 2, 80 12 T 160 12 T 240 10 T 296 12" fill="none" stroke="#06b6d4" strokeWidth="4" strokeLinecap="round" />
              </svg>
            </div>
            <p className="max-w-sm text-xl leading-snug opacity-80">
              {fr
                ? "Le jeu du téléphone… en dessins. Dessine, passe le carnet, et regarde ton idée se déformer de joueur en joueur."
                : "Telephone… with drawings. Draw, pass the sketchbook, and watch your idea get twisted from player to player."}
            </p>
          </div>

          {/* Players strip */}
          <div className="mb-8 flex items-center gap-3">
            {PLAYERS.map((player, i) => (
              <div key={player.name} className="flex flex-col items-center gap-1">
                <Avatar
                  index={i}
                  size={44}
                  active={(phase === "draw" && i === 0) || ((phase === "passing" || phase === "guess") && i === current.guesser)}
                />
                <span className="text-sm">{fr ? player.name : player.nameEn}</span>
              </div>
            ))}
            {phase !== "lobby" && phase !== "final" && (
              <span className={`${caveat.className} ml-auto text-3xl`}>
                {fr ? "Manche" : "Round"} {round + 1}/{ROUNDS.length}
              </span>
            )}
          </div>

          <AnimatePresence mode="wait">
            {/* LOBBY */}
            {phase === "lobby" && (
              <motion.div key="lobby" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }} className="grid gap-8 md:grid-cols-[1.2fr_1fr]">
                <Sketch rotate={-1.2} color="#9333ea">
                  <Tape className="-top-3 left-8" color="#a5f3fc" />
                  <div className="p-6 sm:p-8">
                    <p className={`${caveat.className} mb-3 text-4xl font-bold`}>{fr ? "Salon de jeu" : "Game lobby"}</p>
                    <p className="mb-5 text-xl leading-relaxed">
                      {fr
                        ? "4 joueurs, 4 manches. À chaque manche tu reçois un modèle à dessiner, puis tu passes le carnet. Le joueur suivant devra deviner ce que tu as dessiné… sans voir le modèle."
                        : "4 players, 4 rounds. Each round you get something to draw, then pass the sketchbook. The next player has to guess what you drew… without seeing the original."}
                    </p>
                    <ul className="mb-6 space-y-1 text-lg opacity-80">
                      <li>✎ {fr ? "chaque manche débloque un morceau du projet" : "each round unlocks part of the project"}</li>
                      <li>⏱ {fr ? `${ROUND_SECONDS} secondes par dessin` : `${ROUND_SECONDS} seconds per drawing`}</li>
                      <li>⟿ {fr ? "à la fin : la révélation de la chaîne" : "at the end: the chain reveal"}</li>
                    </ul>
                    <button
                      type="button"
                      onClick={() => startRound(0)}
                      className={`${caveat.className} rounded-full px-8 py-2.5 text-3xl font-bold text-white transition hover:-translate-y-0.5`}
                      style={{ background: "#ec4899", boxShadow: `3px 4px 0 ${INK}` }}
                    >
                      {fr ? "Lancer la partie !" : "Start the game!"}
                    </button>
                  </div>
                </Sketch>
                <div className="relative hidden md:block">
                  {ROUNDS.slice(0, 3).map((r, i) => (
                    <div key={i} className="absolute" style={{ left: `${i * 18}%`, top: `${i * 22}%`, transform: `rotate(${[-8, 5, -3][i]}deg)` }}>
                      <Sketch color={PLAYERS[i + 1].color}>
                        <div className="p-2">
                          <canvas
                            width={140}
                            height={140}
                            className="block h-[140px] w-[140px] rounded"
                            ref={(canvas) => {
                              const ctx = canvas?.getContext("2d")
                              if (!ctx) return
                              ctx.fillStyle = "#fff"
                              ctx.fillRect(0, 0, 140, 140)
                              DRAWINGS[r.drawing].draw(ctx, 140)
                            }}
                          />
                        </div>
                      </Sketch>
                    </div>
                  ))}
                </div>
              </motion.div>
            )}

            {/* DRAW */}
            {phase === "draw" && (
              <motion.div key={`draw-${round}`} initial={{ opacity: 0, x: 40 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -60, rotate: -4 }} className="grid gap-8 md:grid-cols-[1fr_1.4fr]">
                <div className="flex flex-col gap-5">
                  <Sketch rotate={2} color="#ec4899">
                    <Tape className="-top-3 left-1/2 -translate-x-1/2" color="#fde68a" rotate={3} />
                    <div className="p-5">
                      <p className="text-lg opacity-70">{fr ? "Ta mission :" : "Your mission:"}</p>
                      <p className={`${caveat.className} text-5xl font-bold`}>
                        {fr ? `dessine « ${reference.name.toLowerCase()} »` : `draw “${reference.nameEn.toLowerCase()}”`}
                      </p>
                    </div>
                  </Sketch>
                  <Sketch rotate={-2}>
                    <div className="p-3">
                      <p className="mb-2 px-1 text-base opacity-70">{fr ? "Modèle (que Léa, Jean et Max ne verront pas)" : "Reference (Léa, Jean and Max won't see it)"}</p>
                      <canvas
                        width={240}
                        height={240}
                        className="mx-auto block aspect-square w-full max-w-[240px] rounded-lg"
                        ref={(canvas) => {
                          const ctx = canvas?.getContext("2d")
                          if (!ctx) return
                          ctx.fillStyle = "#fff"
                          ctx.fillRect(0, 0, 240, 240)
                          reference.draw(ctx, 240)
                        }}
                      />
                    </div>
                  </Sketch>
                  <p className="text-lg opacity-70">
                    {fr ? `Ensuite, le carnet part chez ${guesser.name}…` : `Then the sketchbook goes to ${guesser.nameEn}…`}
                  </p>
                </div>
                <DrawingBoard lang={lang} onSubmit={handleSubmit} secondsLeft={secondsLeft} />
              </motion.div>
            )}

            {/* PASSING */}
            {phase === "passing" && (
              <motion.div key={`pass-${round}`} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="flex min-h-[420px] flex-col items-center justify-center gap-6">
                <motion.div initial={{ x: -220, rotate: -20, scale: 0.9 }} animate={{ x: 0, rotate: 4, scale: 1 }} transition={{ type: "spring", stiffness: 60, damping: 12 }}>
                  <Sketch>
                    <div className="p-2">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={drawings[round]} alt="" className="h-48 w-48 rounded" />
                    </div>
                  </Sketch>
                </motion.div>
                <div className="flex items-center gap-3 text-2xl">
                  <Avatar index={current.guesser} size={40} active />
                  <span>
                    {fr ? `${guesser.name} regarde ton dessin` : `${guesser.nameEn} is looking at your drawing`}
                    <motion.span animate={{ opacity: [0, 1, 0] }} transition={{ duration: 1.2, repeat: Infinity }}>…</motion.span>
                  </span>
                </div>
              </motion.div>
            )}

            {/* GUESS + unlocked note */}
            {phase === "guess" && (
              <motion.div key={`guess-${round}`} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, y: -20 }} className="grid gap-8 md:grid-cols-2">
                <div className="flex flex-col items-center gap-5">
                  <Sketch rotate={-3}>
                    <div className="p-2">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={drawings[round]} alt="" className="h-56 w-56 rounded" />
                    </div>
                  </Sketch>
                  <motion.div initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: "spring", stiffness: 160, damping: 12, delay: 0.15 }} className="flex items-start gap-3">
                    <Avatar index={current.guesser} size={44} />
                    <div className="relative rounded-2xl rounded-tl-sm border-2 bg-white px-4 py-2" style={{ borderColor: INK }}>
                      <p className="text-base opacity-60">{fr ? `${guesser.name} a compris :` : `${guesser.nameEn} thinks it's:`}</p>
                      <p className={`${caveat.className} text-3xl font-bold`} style={{ color: guesser.color }}>
                        « {guessText(round)} »
                      </p>
                    </div>
                  </motion.div>
                  <p className="text-lg opacity-70">
                    {fr ? `(c'était « ${reference.name.toLowerCase()} »… le message a déjà zigzagué)` : `(it was “${reference.nameEn.toLowerCase()}”… the message already zigzagged)`}
                  </p>
                </div>

                <motion.div initial={{ y: 40, rotate: 6, opacity: 0 }} animate={{ y: 0, rotate: 1.5, opacity: 1 }} transition={{ delay: 0.5, type: "spring", stiffness: 80, damping: 14 }}>
                  <Sketch rotate={0} color={["#9333ea", "#06b6d4", "#ec4899", "#f59e0b"][round]}>
                    <Tape className="-top-3 right-10" color="#c4b5fd" rotate={5} />
                    <div className="p-6 text-xl leading-relaxed">
                      <p className="mb-1 text-base uppercase tracking-widest opacity-50">{fr ? "Débloqué" : "Unlocked"} · {round + 1}/{ROUNDS.length}</p>
                      <RoundNote round={round} lang={lang} />
                      <button
                        type="button"
                        onClick={() => (round < ROUNDS.length - 1 ? startRound(round + 1) : setPhase("final"))}
                        className={`${caveat.className} mt-6 rounded-full px-6 py-2 text-2xl font-bold text-white transition hover:-translate-y-0.5`}
                        style={{ background: INK, boxShadow: "3px 4px 0 #ec4899" }}
                      >
                        {round < ROUNDS.length - 1 ? (fr ? "Manche suivante →" : "Next round →") : fr ? "Révéler la chaîne ✦" : "Reveal the chain ✦"}
                      </button>
                    </div>
                  </Sketch>
                </motion.div>
              </motion.div>
            )}

            {/* FINAL: the chain reveal */}
            {phase === "final" && (
              <motion.div key="final" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex flex-col gap-10">
                <h2 className={`${caveat.className} text-center text-6xl font-bold`}>{fr ? "La révélation de la chaîne" : "The chain reveal"}</h2>
                <div className="flex flex-col gap-6">
                  {ROUNDS.map((r, i) => (
                    <motion.div
                      key={i}
                      initial={{ opacity: 0, x: i % 2 ? 60 : -60 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: i * 0.35 }}
                      className="flex items-center gap-2 overflow-x-auto pb-2 sm:gap-3"
                    >
                      <Sketch rotate={-2} className="shrink-0">
                        <p className={`${caveat.className} w-32 px-3 py-6 text-center text-3xl font-bold sm:w-40`}>{fr ? DRAWINGS[r.drawing].name : DRAWINGS[r.drawing].nameEn}</p>
                      </Sketch>
                      <ZigzagLink color={PLAYERS[0].color} />
                      <Sketch rotate={1.5} className="shrink-0">
                        <div className="p-1.5">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={drawings[i]} alt="" className="h-28 w-28 rounded sm:h-32 sm:w-32" />
                        </div>
                      </Sketch>
                      <ZigzagLink color={PLAYERS[r.guesser].color} />
                      <Sketch rotate={-1} className="shrink-0" color={PLAYERS[r.guesser].color}>
                        <div className="w-44 px-3 py-4 sm:w-56">
                          <p className="text-sm opacity-60">{fr ? PLAYERS[r.guesser].name : PLAYERS[r.guesser].nameEn}</p>
                          <p className={`${caveat.className} text-2xl font-bold leading-tight`}>« {guessText(i)} »</p>
                        </div>
                      </Sketch>
                    </motion.div>
                  ))}
                </div>

                <Sketch rotate={-0.5} color="#f59e0b">
                  <Tape className="-top-3 left-12" color="#fde68a" />
                  <div className="p-5 sm:p-6">
                    <p className={`${caveat.className} mb-4 text-4xl font-bold`}>{fr ? "La présentation du projet" : "The project deck"}</p>
                    <div className="aspect-video w-full overflow-hidden rounded-lg border-2" style={{ borderColor: INK }}>
                      <iframe src="https://www.canva.com/design/DAG_cLuhVSw/synMzn4iF9134bSFYLI5dA/view?embed" className="h-full w-full" allowFullScreen title="ZigZag" />
                    </div>
                    <div className="mt-5 flex flex-wrap gap-3 text-lg">
                      {[
                        { href: "https://zig-zag.fun", label: fr ? "Jouer sur zig-zag.fun" : "Play on zig-zag.fun", icon: <ExternalLink className="h-4 w-4" />, bg: "#ec4899" },
                        { href: "https://github.com/jeanlisek/ZigZag", label: fr ? "Code source" : "Source code", icon: <Github className="h-4 w-4" />, bg: INK },
                        { href: "https://www.canva.com/design/DAG_cLuhVSw/synMzn4iF9134bSFYLI5dA/view", label: fr ? "Ouvrir dans Canva" : "Open in Canva", icon: <ExternalLink className="h-4 w-4" />, bg: "#06b6d4" },
                      ].map((link) => (
                        <a
                          key={link.href}
                          href={link.href}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-2 rounded-full px-5 py-1.5 text-white transition hover:-translate-y-0.5"
                          style={{ background: link.bg, boxShadow: `2px 3px 0 ${INK}` }}
                        >
                          {link.icon}
                          {link.label}
                        </a>
                      ))}
                      <button type="button" onClick={restart} className="inline-flex items-center gap-2 rounded-full border-2 px-5 py-1.5 transition hover:-translate-y-0.5" style={{ borderColor: INK }}>
                        <RotateCcw className="h-4 w-4" />
                        {fr ? "Rejouer" : "Play again"}
                      </button>
                    </div>
                  </div>
                </Sketch>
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
              className={`${patrickHand.className} relative max-w-md rounded-2xl border-2 p-5 pr-28 text-lg shadow-2xl`}
              style={{ background: PAPER, color: INK, borderColor: INK }}
              onClick={(event) => event.stopPropagation()}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={assetPath("/images/easter-eggs/personnage-easteregg.webp")}
                alt=""
                aria-hidden="true"
                className="pointer-events-none absolute bottom-full right-3 z-10 w-36 translate-y-[15px]"
              />
              <h3 className={`${caveat.className} mb-2 text-3xl font-bold`}>Easter egg - ZigZag</h3>
              <div className="space-y-2 leading-snug">
                <p><strong>{fr ? "Direction artistique :" : "Art direction:"}</strong> {fr ? "un carnet de croquis : polices manuscrites (Caveat, Patrick Hand via `next/font`), contours « tremblés » grâce à un filtre SVG `feTurbulence` + `feDisplacementMap`, et scotch washi." : "a sketchbook: handwritten fonts (Caveat, Patrick Hand via `next/font`), “wobbly” outlines from an SVG `feTurbulence` + `feDisplacementMap` filter, and washi tape."}</p>
                <p><strong>{fr ? "Boucle de jeu :" : "Game loop:"}</strong> {fr ? "une machine à états `lobby → draw → passing → guess → final` reproduit le principe de ZigZag : ton dessin part chez un autre joueur qui l'interprète." : "a `lobby → draw → passing → guess → final` state machine mirrors ZigZag itself: your drawing goes to another player who interprets it."}</p>
                <p><strong>{fr ? "Dessin :" : "Drawing:"}</strong> {fr ? "Canvas 2D avec Pointer Events (souris + tactile), lissage quadratique, seau `floodFill` avec tolérance, et historique `ImageData` pour annuler." : "Canvas 2D with Pointer Events (mouse + touch), quadratic smoothing, tolerant `floodFill` bucket, and an `ImageData` history for undo."}</p>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <Footer />
    </div>
  )
}
