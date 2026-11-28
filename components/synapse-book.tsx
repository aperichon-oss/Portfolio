"use client"

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react"
import {
  animate,
  motion,
  motionValue,
  useMotionValue,
  useMotionValueEvent,
  useSpring,
  useTransform,
  type MotionValue,
} from "framer-motion"
import { ChevronLeft, ChevronRight, X } from "lucide-react"

export type BookChapter = {
  title: string
  subtitle: string
  content: ReactNode
}

type SynapseBookProps = {
  chapters: BookChapter[]
  coverSrc?: string
  language: "fr" | "en"
  openLabel: string
  closeLabel: string
}

const ROMAN = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII"]
const FLIP_SPRING = { type: "spring" as const, stiffness: 70, damping: 16, mass: 0.9 }

/* ------------------------------------------------------------------ */
/* Paper faces                                                         */
/* ------------------------------------------------------------------ */

function Paper({ side, children }: { side: "left" | "right"; children: ReactNode }) {
  return (
    <div
      className="absolute inset-0 overflow-hidden bg-[#f3e3c4]"
      style={{
        borderRadius: side === "right" ? "2px 6px 6px 2px" : "6px 2px 2px 6px",
        backgroundImage:
          "radial-gradient(ellipse at 50% 40%, rgba(255,250,235,0.85), rgba(243,227,196,0) 70%), url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='n'%3E%3CfeTurbulence baseFrequency='0.9' numOctaves='2'/%3E%3CfeColorMatrix values='0 0 0 0 0.45 0 0 0 0 0.3 0 0 0 0 0.12 0 0 0 0.06 0'/%3E%3C/filter%3E%3Crect width='160' height='160' filter='url(%23n)'/%3E%3C/svg%3E\")",
      }}
    >
      {/* gutter shadow near the spine */}
      <div
        className="pointer-events-none absolute inset-y-0 w-16"
        style={{
          [side === "right" ? "left" : "right"]: 0,
          background:
            side === "right"
              ? "linear-gradient(to right, rgba(92,52,18,0.28), rgba(92,52,18,0.08) 35%, transparent)"
              : "linear-gradient(to left, rgba(92,52,18,0.28), rgba(92,52,18,0.08) 35%, transparent)",
        }}
      />
      {children}
    </div>
  )
}

function ChapterTitlePage({ chapter, index, total, language }: { chapter: BookChapter; index: number; total: number; language: "fr" | "en" }) {
  return (
    <Paper side="left">
      <div className="relative flex h-full flex-col items-center justify-center px-[12%] text-center">
        <p className="font-serif text-xs uppercase tracking-[0.35em] text-amber-800/60">
          {language === "fr" ? "Chapitre" : "Chapter"} {ROMAN[index] ?? index + 1}
        </p>
        <div className="my-5 h-px w-16 bg-gradient-to-r from-transparent via-amber-700/50 to-transparent" />
        <h3 className="font-serif text-[clamp(1.4rem,2.6vw,2.2rem)] font-bold leading-tight text-amber-950">{chapter.title}</h3>
        <p className="mt-3 font-serif text-[clamp(0.75rem,1.1vw,0.95rem)] italic leading-relaxed text-amber-800/80">{chapter.subtitle}</p>
        <div className="mt-6 text-amber-700/40">❦</div>
        <span className="absolute bottom-[5%] left-1/2 -translate-x-1/2 font-serif text-xs text-amber-700/50">
          {index * 2 + 1} / {total * 2}
        </span>
      </div>
    </Paper>
  )
}

function ChapterContentPage({ chapter, index, total }: { chapter: BookChapter; index: number; total: number }) {
  return (
    <Paper side="right">
      <div className="relative flex h-full flex-col px-[9%] pb-[9%] pt-[8%]">
        <p className="mb-3 border-b border-amber-800/15 pb-2 font-serif text-[0.7rem] uppercase tracking-[0.25em] text-amber-800/55">
          {chapter.title}
        </p>
        <div className="book-scroll min-h-0 flex-1 overflow-y-auto pr-1 text-[clamp(0.66rem,1.05vw,0.84rem)] leading-relaxed text-amber-950">
          {chapter.content}
        </div>
        <span className="absolute bottom-[4%] right-[8%] font-serif text-xs text-amber-700/50">{index * 2 + 2}</span>
      </div>
    </Paper>
  )
}

function Endpaper({ language }: { language: "fr" | "en" }) {
  return (
    <Paper side="right">
      <div className="flex h-full flex-col items-center justify-center gap-3 px-[12%] text-center font-serif text-amber-900/70">
        <div className="text-2xl">❧</div>
        <p className="text-sm italic">{language === "fr" ? "Fin" : "The End"}</p>
      </div>
    </Paper>
  )
}

/* ------------------------------------------------------------------ */
/* One sheet = front (right page) + back (left page), hinged on spine  */
/* ------------------------------------------------------------------ */

function Sheet({
  angle,
  front,
  back,
  onPointerDown,
}: {
  angle: MotionValue<number>
  front: ReactNode
  back: ReactNode
  onPointerDown: (event: React.PointerEvent) => void
}) {
  // Light & shadow follow the turn: darkest when the page stands upright.
  const lift = useTransform(angle, (a) => Math.sin((-a * Math.PI) / 180))
  const frontShade = useTransform(lift, (l) => `linear-gradient(to left, rgba(40,20,5,${0.05 + l * 0.35}), rgba(40,20,5,${l * 0.12}) 60%, transparent)`)
  const backShade = useTransform(lift, (l) => `linear-gradient(to right, rgba(40,20,5,${0.05 + l * 0.35}), rgba(40,20,5,${l * 0.12}) 60%, transparent)`)
  const shadowOpacity = useTransform(lift, (l) => l * 0.45)
  // While the page is in the air it is drawn as hinged strips so it can bend.
  const [bending, setBending] = useState(false)
  useMotionValueEvent(angle, "change", (a) => setBending(a < -0.5 && a > -179.5))

  return (
    <motion.div
      className="pointer-events-auto absolute right-0 top-0 h-full w-1/2 cursor-grab touch-none select-none active:cursor-grabbing"
      style={{ rotateY: angle, transformOrigin: "left center", transformStyle: "preserve-3d" }}
      onPointerDown={onPointerDown}
    >
      {bending ? (
        <BendingStrips angle={angle} front={front} back={back} index={0} />
      ) : (
        <>
          {/* front: right-hand page */}
          <div className="absolute inset-0" style={{ backfaceVisibility: "hidden", WebkitBackfaceVisibility: "hidden" }}>
            {front}
            <motion.div className="pointer-events-none absolute inset-0" style={{ background: frontShade }} />
          </div>
          {/* back: left-hand page of the next spread */}
          <div className="absolute inset-0" style={{ transform: "rotateY(180deg)", backfaceVisibility: "hidden", WebkitBackfaceVisibility: "hidden" }}>
            {back}
            <motion.div className="pointer-events-none absolute inset-0" style={{ background: backShade }} />
          </div>
        </>
      )}
      {/* drop shadow cast while the page is in the air */}
      <motion.div
        className="pointer-events-none absolute inset-0 -z-10 rounded-md"
        style={{ opacity: shadowOpacity, boxShadow: "0 30px 60px rgba(30,15,5,0.55)" }}
      />
    </motion.div>
  )
}

/* Paper curl: the page is split into hinged strips, each bending a little more
   than the previous one, so the free edge trails behind like real paper. */
const STRIPS = 8
const MAX_BEND_DEG = 7 // per strip

function BendingStrips({ angle, front, back, index }: { angle: MotionValue<number>; front: ReactNode; back: ReactNode; index: number }) {
  const bend = useTransform(angle, (a) => {
    const lift = Math.sin((-a * Math.PI) / 180)
    return index === 0 ? 0 : lift * MAX_BEND_DEG * (0.6 + (index / STRIPS) * 0.9)
  })
  const shade = useTransform(angle, (a) => {
    const lift = Math.sin((-a * Math.PI) / 180)
    return 0.03 + lift * (0.04 + (index / STRIPS) * 0.08)
  })
  const width = `${100 / STRIPS}%`

  return (
    <motion.div
      className="absolute top-0 h-full"
      style={{
        left: index === 0 ? 0 : "100%",
        width: index === 0 ? width : "100%",
        rotateY: bend,
        transformOrigin: "left center",
        transformStyle: "preserve-3d",
      }}
    >
      {/* front slice */}
      <div className="absolute inset-y-0 left-0 -right-px overflow-hidden" style={{ backfaceVisibility: "hidden", WebkitBackfaceVisibility: "hidden" }}>
        <div className="absolute top-0 h-full" style={{ width: `${STRIPS * 100}%`, left: `${-index * 100}%` }}>
          {front}
        </div>
        <motion.div className="pointer-events-none absolute inset-0 bg-[#2a1405]" style={{ opacity: shade }} />
      </div>
      {/* back slice (mirrored) */}
      <div className="absolute inset-y-0 -left-px right-0 overflow-hidden" style={{ transform: "rotateY(180deg)", backfaceVisibility: "hidden", WebkitBackfaceVisibility: "hidden" }}>
        <div className="absolute top-0 h-full" style={{ width: `${STRIPS * 100}%`, left: `${-(STRIPS - 1 - index) * 100}%` }}>
          {back}
        </div>
        <motion.div className="pointer-events-none absolute inset-0 bg-[#2a1405]" style={{ opacity: shade }} />
      </div>
      {index < STRIPS - 1 && <BendingStrips angle={angle} front={front} back={back} index={index + 1} />}
    </motion.div>
  )
}

/* ------------------------------------------------------------------ */
/* Cover drawn in code: leather, gold foil, neural network             */
/* ------------------------------------------------------------------ */

const COVER_NODES: [number, number][] = [
  [50, 30], [30, 40], [70, 40], [22, 58], [42, 55], [58, 55], [78, 58], [35, 72], [50, 68], [65, 72],
]
const COVER_LINKS = [[0, 1], [0, 2], [1, 3], [1, 4], [2, 5], [2, 6], [4, 5], [3, 7], [4, 8], [5, 8], [6, 9], [7, 8], [8, 9], [0, 4], [0, 5]]
const LEATHER_NOISE = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='120' height='120'%3E%3Cfilter id='l'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='1.2' numOctaves='3'/%3E%3CfeColorMatrix values='0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0.35 0'/%3E%3C/filter%3E%3Crect width='120' height='120' filter='url(%23l)'/%3E%3C/svg%3E")`

export function BookCover({ language }: { language: "fr" | "en" }) {
  return (
    <div
      className="absolute inset-0 overflow-hidden rounded-r-md rounded-l-sm"
      style={{
        backgroundImage: `${LEATHER_NOISE}, radial-gradient(ellipse at 35% 25%, #6b2a1c 0%, #4a1a12 45%, #2b0e0a 100%)`,
        backgroundBlendMode: "multiply",
        boxShadow: "inset 10px 0 18px rgba(0,0,0,0.55), inset -2px 0 6px rgba(255,200,150,0.12)",
      }}
    >
      <svg viewBox="0 0 100 140" className="absolute inset-0 h-full w-full" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <linearGradient id="synapse-gold" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#f6e27a" />
            <stop offset="0.35" stopColor="#c9952c" />
            <stop offset="0.6" stopColor="#fff1a8" />
            <stop offset="1" stopColor="#a8741c" />
          </linearGradient>
        </defs>
        <rect x="7" y="7" width="86" height="126" rx="2" fill="none" stroke="url(#synapse-gold)" strokeWidth="0.8" />
        <rect x="10" y="10" width="80" height="120" rx="1.5" fill="none" stroke="url(#synapse-gold)" strokeWidth="0.35" strokeDasharray="1.2 1" />
        {COVER_LINKS.map(([i, j], k) => (
          <line key={k} x1={COVER_NODES[i][0]} y1={COVER_NODES[i][1]} x2={COVER_NODES[j][0]} y2={COVER_NODES[j][1]} stroke="url(#synapse-gold)" strokeWidth="0.45" opacity="0.85" />
        ))}
        {COVER_NODES.map(([x, y], k) => (
          <circle key={k} cx={x} cy={y} r={k === 0 || k === 8 ? 2.2 : 1.4} fill="url(#synapse-gold)" />
        ))}
        {[[7, 7, 0], [93, 7, 90], [93, 133, 180], [7, 133, 270]].map(([x, y, r]) => (
          <path key={`${x}-${y}`} d="M0 0 L9 0 L9 2 L2 2 L2 9 L0 9 Z" fill="url(#synapse-gold)" transform={`translate(${x} ${y}) rotate(${r})`} />
        ))}
      </svg>
      <div className="absolute inset-x-0 bottom-[17%] flex flex-col items-center text-center">
        <p
          className="font-serif text-[clamp(1.6rem,3.6vw,2.6rem)] font-bold uppercase tracking-[0.22em]"
          style={{
            background: "linear-gradient(180deg,#fff3b0,#d9a63a 45%,#8a5a12 55%,#f2d06b)",
            WebkitBackgroundClip: "text",
            backgroundClip: "text",
            color: "transparent",
            filter: "drop-shadow(0 1px 0 rgba(0,0,0,0.6))",
          }}
        >
          Synapse
        </p>
        <p className="mt-1 font-serif text-[clamp(0.55rem,1vw,0.75rem)] uppercase tracking-[0.3em] text-[#e9c46a]/80">
          {language === "fr" ? "Assistant RAG · Thèses" : "RAG assistant · Theses"}
        </p>
      </div>
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-br from-white/10 via-transparent to-black/30" />
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Book                                                                */
/* ------------------------------------------------------------------ */

export default function SynapseBook({ chapters, language, openLabel, closeLabel }: SynapseBookProps) {
  const total = chapters.length
  const sheetCount = total + 1 // cover + one sheet per chapter
  const angles = useMemo(() => Array.from({ length: sheetCount }, () => motionValue(0)), [sheetCount])
  const [flipped, setFlipped] = useState(0) // number of sheets turned to the left
  const bookRef = useRef<HTMLDivElement>(null)
  const drag = useRef<{ sheet: number; startX: number; from: number; moved: boolean; width: number } | null>(null)
  const justDragged = useRef(false)

  // Mouse-driven tilt for the 3D feel
  const tiltX = useSpring(useMotionValue(14), { stiffness: 60, damping: 14 })
  const tiltY = useSpring(useMotionValue(0), { stiffness: 60, damping: 14 })
  // Closed book sits centred on its cover; open book centred on the spine
  const shiftX = useSpring(useMotionValue(-25), { stiffness: 80, damping: 18 })
  const shift = useTransform(shiftX, (v) => `${v}%`)

  useEffect(() => {
    shiftX.set(flipped === 0 ? -25 : flipped >= sheetCount ? 25 : 0)
  }, [flipped, sheetCount, shiftX])

  const turnTo = useCallback(
    (target: number) => {
      const clamped = Math.max(0, Math.min(sheetCount - 1, target))
      const forward = clamped > flipped
      const order = forward
        ? Array.from({ length: clamped - flipped }, (_, i) => flipped + i)
        : Array.from({ length: flipped - clamped }, (_, i) => flipped - 1 - i)
      order.forEach((sheet, i) => {
        window.setTimeout(() => animate(angles[sheet], forward ? -180 : 0, FLIP_SPRING), i * 140)
      })
      setFlipped(clamped)
    },
    [angles, flipped, sheetCount],
  )

  const next = useCallback(() => turnTo(flipped + 1), [flipped, turnTo])
  const prev = useCallback(() => turnTo(flipped - 1), [flipped, turnTo])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "ArrowRight") next()
      if (event.key === "ArrowLeft") prev()
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [next, prev])

  /* --- drag a page with the mouse/finger --- */
  const startDrag = (sheet: number) => (event: React.PointerEvent) => {
    const width = bookRef.current?.getBoundingClientRect().width ?? 800
    drag.current = { sheet, startX: event.clientX, from: angles[sheet].get(), moved: false, width: width / 2 }
  }

  useEffect(() => {
    const onMove = (event: PointerEvent) => {
      const d = drag.current
      if (!d) return
      const dx = event.clientX - d.startX
      if (!d.moved && Math.abs(dx) < 8) return
      d.moved = true
      const angle = Math.max(-180, Math.min(0, d.from + (dx / d.width) * 180))
      angles[d.sheet].set(angle)
    }
    const onUp = () => {
      const d = drag.current
      drag.current = null
      if (!d || !d.moved) return
      justDragged.current = true
      window.setTimeout(() => (justDragged.current = false), 0)
      const angle = angles[d.sheet].get()
      const turned = angle < -90
      animate(angles[d.sheet], turned ? -180 : 0, FLIP_SPRING)
      setFlipped(turned ? d.sheet + 1 : d.sheet)
    }
    window.addEventListener("pointermove", onMove)
    window.addEventListener("pointerup", onUp)
    return () => {
      window.removeEventListener("pointermove", onMove)
      window.removeEventListener("pointerup", onUp)
    }
  }, [angles])

  const onSheetClick = (sheet: number) => (event: React.MouseEvent) => {
    if (justDragged.current || (event.target as HTMLElement).closest("button, a, input")) return
    if (sheet === flipped) next()
    else if (sheet === flipped - 1) prev()
  }

  const handleMouseMove = (event: React.MouseEvent) => {
    const rect = event.currentTarget.getBoundingClientRect()
    const x = (event.clientX - rect.left) / rect.width - 0.5
    const y = (event.clientY - rect.top) / rect.height - 0.5
    tiltY.set(x * 10)
    tiltX.set(14 - y * 8)
  }

  const chapterIndex = Math.min(Math.max(flipped - 1, 0), total - 1)

  return (
    <div className="flex w-full flex-col items-center">
      <div
        className="relative flex w-full justify-center py-6"
        style={{ perspective: "2400px" }}
        onMouseMove={handleMouseMove}
        onMouseLeave={() => {
          tiltX.set(14)
          tiltY.set(0)
        }}
      >
        <motion.div
          ref={bookRef}
          className="relative aspect-[1.48] w-[min(94vw,980px,calc((100vh-12rem)*1.48))]"
          style={{ rotateX: tiltX, rotateY: tiltY, x: shift, transformStyle: "preserve-3d" }}
        >
          {/* back cover & page block under everything */}
          <div
            className="absolute right-0 top-0 h-full w-1/2 rounded-r-md bg-[#3a120d]"
            style={{ transform: "translateZ(-6px)", boxShadow: "0 40px 80px rgba(20,10,0,0.55)" }}
          />
          {flipped > 0 && (
            <div
              className="absolute left-0 top-0 h-full w-1/2 rounded-l-md bg-[#3a120d]"
              style={{ transform: "translateZ(-6px)", boxShadow: "0 40px 80px rgba(20,10,0,0.55)" }}
            />
          )}
          {/* stacked page edges (thickness) */}
          <div
            className="absolute right-[4px] top-[3px] h-[calc(100%-6px)] w-[calc(50%-4px)] rounded-r-sm bg-[#e8d3ad]"
            style={{ transform: "translateZ(-3px)", boxShadow: "2px 1px 0 #dcc196, 4px 2px 0 #cfb284, 6px 3px 0 #c2a372" }}
          />
          <div className="absolute right-0 top-0 h-full w-1/2" style={{ transform: "translateZ(-1px)" }}>
            <Endpaper language={language} />
          </div>

          {Array.from({ length: sheetCount }, (_, sheet) => {
            const isCover = sheet === 0
            const front = isCover ? (
              <BookCover language={language} />
            ) : (
              <ChapterContentPage chapter={chapters[sheet - 1]} index={sheet - 1} total={total} />
            )
            const back =
              sheet < total ? (
                <ChapterTitlePage chapter={chapters[sheet]} index={sheet} total={total} language={language} />
              ) : (
                <Paper side="left">
                  <div className="flex h-full items-center justify-center font-serif text-amber-800/50">Synapse</div>
                </Paper>
              )
            // In 3D, stacking order comes from depth: unturned sheets -> first on top,
            // turned sheets -> last on top.
            const depth = sheet < flipped ? sheet * 0.6 + 0.6 : (sheetCount - sheet) * 0.6
            return (
              <div
                key={sheet}
                onClick={onSheetClick(sheet)}
                className="pointer-events-none absolute inset-0"
                style={{ transform: `translateZ(${depth}px)`, transformStyle: "preserve-3d" }}
              >
                <Sheet angle={angles[sheet]} front={front} back={back} onPointerDown={startDrag(sheet)} />
              </div>
            )
          })}

          {/* corner hint on the right page */}
          {flipped < sheetCount - 1 && (
            <motion.button
              type="button"
              aria-label={language === "fr" ? "Page suivante" : "Next page"}
              onClick={next}
              className="absolute bottom-0 right-0 h-14 w-14"
              style={{ transform: "translateZ(12px)" }}
              animate={{ opacity: [0.35, 0.9, 0.35] }}
              transition={{ duration: 2.4, repeat: Infinity }}
            >
              <span
                className="absolute bottom-0 right-0 h-10 w-10"
                style={{ background: "linear-gradient(135deg, transparent 50%, rgba(120,70,20,0.35) 50%, rgba(255,245,225,0.95) 75%)", borderRadius: "0 0 6px 0" }}
              />
            </motion.button>
          )}
        </motion.div>
      </div>

      {/* controls */}
      <div className="mt-2 flex items-center gap-4">
        <button
          type="button"
          onClick={prev}
          disabled={flipped === 0}
          aria-label={language === "fr" ? "Page précédente" : "Previous page"}
          className="flex h-10 w-10 items-center justify-center rounded-full border border-amber-700/40 bg-gradient-to-r from-amber-900 via-yellow-800 to-amber-500 text-white shadow-md shadow-amber-900/25 transition hover:opacity-90 disabled:opacity-35"
        >
          <ChevronLeft className="h-5 w-5" />
        </button>

        {flipped === 0 ? (
          <button
            type="button"
            onClick={next}
            className="rounded-full border border-amber-700/40 bg-gradient-to-r from-amber-900 via-yellow-800 to-amber-500 px-6 py-2.5 text-sm font-semibold text-white shadow-lg shadow-amber-900/30 transition hover:opacity-90"
          >
            {openLabel}
          </button>
        ) : (
          <div className="flex gap-2">
            {chapters.map((chapter, index) => (
              <button
                key={chapter.title}
                type="button"
                aria-label={chapter.title}
                onClick={() => turnTo(index + 1)}
                className={`h-2 rounded-full transition-all ${
                  index === chapterIndex ? "w-6 bg-gradient-to-r from-amber-900 via-yellow-800 to-amber-500" : "w-2 bg-amber-800/30 hover:bg-amber-700/50"
                }`}
              />
            ))}
          </div>
        )}

        <button
          type="button"
          onClick={next}
          disabled={flipped >= sheetCount - 1}
          aria-label={language === "fr" ? "Page suivante" : "Next page"}
          className="flex h-10 w-10 items-center justify-center rounded-full border border-amber-700/40 bg-gradient-to-r from-amber-900 via-yellow-800 to-amber-500 text-white shadow-md shadow-amber-900/25 transition hover:opacity-90 disabled:opacity-35"
        >
          <ChevronRight className="h-5 w-5" />
        </button>

        {flipped > 0 && (
          <button
            type="button"
            onClick={() => turnTo(0)}
            aria-label={closeLabel}
            title={closeLabel}
            className="flex h-10 w-10 items-center justify-center rounded-full border border-amber-700/30 bg-amber-950/40 text-amber-100 transition hover:bg-amber-900/60"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>
      <p className="mt-3 text-xs text-amber-200/60">
        {language === "fr"
          ? "Attrape le coin d'une page et tire-la, ou utilise les flèches du clavier."
          : "Grab a page corner and pull it, or use the keyboard arrows."}
      </p>
    </div>
  )
}
