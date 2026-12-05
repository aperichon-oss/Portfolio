"use client"

/* The school's front, drawn in the same line-art style as the interior scenes:
   a Parisian stone building with a ceramic frieze (a nod to the mosaics of the
   hall), a big arched entrance with a fanlight, and two door leaves that swing
   open in 3D. The drawing has the exact 16:9 ratio of the scene box, so the
   door (an HTML overlay, positioned in %) always sits on the drawn doorway. */

import { motion } from "framer-motion"

const INK = "#3b2a20"
const STONE = "#efe2c8"
const STONE_SHADE = "#e2d2b2"
const BURGUNDY = "#8B2346"
const GOLD = "#FCBA35"

// door in viewBox units (1600 x 900)
export const DOOR = { x: 690, y: 520, w: 220, h: 300 }
const pct = (v: number, of: number) => `${(v / of) * 100}%`

function Window({ x, y, w, h, arched = false, balcony = false }: { x: number; y: number; w: number; h: number; arched?: boolean; balcony?: boolean }) {
  const r = w / 2
  const top = arched ? `M${x} ${y + r} A${r} ${r} 0 0 1 ${x + w} ${y + r}` : `M${x} ${y} L${x + w} ${y}`
  const frame = arched ? `M${x} ${y + h} L${x} ${y + r} A${r} ${r} 0 0 1 ${x + w} ${y + r} L${x + w} ${y + h} Z` : `M${x} ${y} H${x + w} V${y + h} H${x} Z`
  return (
    <g>
      {/* stone surround */}
      <path d={frame} transform={`translate(${x + w / 2} ${y + h / 2}) scale(1.14 1.08) translate(${-(x + w / 2)} ${-(y + h / 2)})`} fill={STONE_SHADE} stroke={INK} strokeWidth={2} />
      <path d={frame} fill="url(#glass)" stroke={INK} strokeWidth={3} />
      {/* glazing bars */}
      <path d={`M${x + w / 2} ${y + (arched ? 0 : 0)} V${y + h} M${x} ${y + h * 0.55} H${x + w} M${x} ${y + h * 0.3} H${x + w}`} stroke="#9a6a3a" strokeWidth={4} />
      <path d={top} fill="none" stroke="#9a6a3a" strokeWidth={4} />
      {/* reflection */}
      <path d={`M${x + w * 0.15} ${y + h * 0.85} L${x + w * 0.45} ${y + h * 0.35}`} stroke="#ffffff" strokeOpacity={0.55} strokeWidth={6} strokeLinecap="round" />
      {balcony && (
        <g>
          <rect x={x - 12} y={y + h - 6} width={w + 24} height={10} fill={INK} />
          <rect x={x - 10} y={y + h - 46} width={w + 20} height={6} fill={INK} />
          {Array.from({ length: Math.floor((w + 20) / 12) + 1 }, (_, i) => (
            <path key={i} d={`M${x - 10 + i * 12} ${y + h - 40} v34`} stroke={INK} strokeWidth={2} />
          ))}
          <path d={`M${x - 10} ${y + h - 23} H${x + w + 10}`} stroke={INK} strokeWidth={2} />
        </g>
      )}
    </g>
  )
}

function Lamp({ x }: { x: number }) {
  return (
    <g>
      <rect x={x - 5} y={560} width={10} height={260} fill="#2f3b33" stroke={INK} strokeWidth={2} />
      <path d={`M${x - 16} 822 H${x + 16} L${x + 10} 800 H${x - 10} Z`} fill="#2f3b33" stroke={INK} strokeWidth={2} />
      <path d={`M${x - 22} 560 L${x + 22} 560 L${x + 14} 520 L${x - 14} 520 Z`} fill="#fff1c2" stroke={INK} strokeWidth={3} />
      <path d={`M${x - 26} 520 H${x + 26} L${x} 500 Z`} fill="#2f3b33" stroke={INK} strokeWidth={2} />
      <circle cx={x} cy={540} r={36} fill={GOLD} opacity={0.18} />
    </g>
  )
}

export function EugeniaFacade() {
  const upperX = [190, 370, 550, 990, 1170, 1350]
  return (
    <svg viewBox="0 0 1600 900" className="absolute inset-0 h-full w-full" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#bcd8ea" />
          <stop offset="1" stopColor="#f4ead7" />
        </linearGradient>
        <linearGradient id="glass" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#a9c7dc" />
          <stop offset="1" stopColor="#5f7f99" />
        </linearGradient>
        <linearGradient id="stone" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={STONE} />
          <stop offset="1" stopColor="#e6d5b4" />
        </linearGradient>
        <pattern id="tiles" width="40" height="40" patternUnits="userSpaceOnUse">
          <rect width="40" height="40" fill="#6f9c7a" />
          <path d="M0 20 L20 0 L40 20 L20 40 Z" fill="#d9a441" stroke={INK} strokeWidth={1.5} />
          <circle cx="20" cy="20" r="5" fill={BURGUNDY} />
        </pattern>
        <pattern id="paving" width="80" height="40" patternUnits="userSpaceOnUse">
          <rect width="80" height="40" fill="#cfc3ae" />
          <path d="M0 0 H80 M0 20 H80 M20 0 V20 M60 20 V40" stroke="#a99c86" strokeWidth={2} />
        </pattern>
      </defs>

      {/* sky and neighbours */}
      <rect width="1600" height="900" fill="url(#sky)" />
      <path d="M0 140 H120 V820 H0 Z" fill="#d8c7a6" stroke={INK} strokeWidth={3} />
      <path d="M1480 120 H1600 V820 H1480 Z" fill="#dcc9a8" stroke={INK} strokeWidth={3} />
      {[40, 1520].map((x) =>
        [220, 380, 540].map((y) => <rect key={`${x}${y}`} x={x} y={y} width={44} height={90} fill="url(#glass)" stroke={INK} strokeWidth={2} />),
      )}

      {/* mansard roof with dormers and chimneys */}
      <path d="M120 150 L180 60 H1420 L1480 150 Z" fill="#8a9bb0" stroke={INK} strokeWidth={3} />
      {[300, 560, 800, 1040, 1300].map((x) => (
        <g key={x}>
          <path d={`M${x - 40} 150 V100 L${x} 70 L${x + 40} 100 V150 Z`} fill={STONE} stroke={INK} strokeWidth={3} />
          <rect x={x - 22} y={100} width={44} height={46} fill="url(#glass)" stroke={INK} strokeWidth={2} />
        </g>
      ))}
      {[230, 1370].map((x) => (
        <rect key={x} x={x} y={28} width={40} height={50} fill="#b97a5a" stroke={INK} strokeWidth={3} />
      ))}

      {/* stone body */}
      <rect x="120" y="150" width="1360" height="670" fill="url(#stone)" stroke={INK} strokeWidth={4} />
      <rect x="110" y="146" width="1380" height="16" fill={STONE_SHADE} stroke={INK} strokeWidth={3} />
      {[300, 440].map((y) => (
        <path key={y} d={`M120 ${y} H1480`} stroke={INK} strokeOpacity={0.35} strokeWidth={2} />
      ))}

      {/* upper floors: tall windows, balconies on the first floor */}
      {upperX.map((x) => (
        <g key={x}>
          <Window x={x} y={180} w={70} h={100} />
          <Window x={x} y={310} w={70} h={115} balcony />
        </g>
      ))}
      <Window x={760} y={180} w={80} h={100} />
      <Window x={760} y={310} w={80} h={115} balcony />

      {/* ceramic frieze above the ground floor, like the mosaics of the hall */}
      <rect x="120" y="455" width="1360" height="40" fill="url(#tiles)" stroke={INK} strokeWidth={3} />

      {/* ground floor: arched shop windows */}
      {[180, 400, 1030, 1250].map((x) => (
        <Window key={x} x={x} y={530} w={170} h={260} arched />
      ))}

      {/* the entrance arch, the sign and the fanlight */}
      <path d="M640 820 V600 A160 160 0 0 1 960 600 V820 Z" fill={STONE_SHADE} stroke={INK} strokeWidth={4} />
      <path d="M690 820 V520 H910 V820 Z" fill="#3a2418" />
      <path d="M690 520 A110 80 0 0 1 910 520 Z" fill="url(#glass)" stroke={INK} strokeWidth={3} />
      {[0.2, 0.4, 0.6, 0.8].map((t) => {
        const a = Math.PI * (1 - t)
        return <path key={t} d={`M800 520 L${800 + Math.cos(a) * 110} ${520 - Math.sin(a) * 80}`} stroke="#9a6a3a" strokeWidth={4} />
      })}
      <rect x="620" y="392" width="360" height="54" rx="8" fill={BURGUNDY} stroke={INK} strokeWidth={3} />
      <text x="800" y="429" textAnchor="middle" fontFamily="Georgia, 'Times New Roman', serif" fontSize="28" fontWeight="700" letterSpacing="3" fill={GOLD}>
        EUGENIA SCHOOL
      </text>

      {/* pavement, lamps, plants */}
      <rect x="0" y="820" width="1600" height="80" fill="url(#paving)" stroke={INK} strokeWidth={3} />
      <path d="M0 822 H1600" stroke={INK} strokeWidth={4} />
      <Lamp x={560} />
      <Lamp x={1040} />
      {[612, 988].map((x) => (
        <g key={x}>
          <path d={`M${x - 22} 820 L${x - 16} 785 H${x + 16} L${x + 22} 820 Z`} fill="#b06a3e" stroke={INK} strokeWidth={2} />
          <circle cx={x} cy={765} r={26} fill="#5f8f5a" stroke={INK} strokeWidth={2} />
          <circle cx={x - 12} cy={752} r={14} fill="#77a96f" />
        </g>
      ))}
    </svg>
  )
}

/** The two door leaves, laid over the drawn doorway; they swing open in 3D. */
export function FacadeDoor({ open, onOpen, label }: { open: boolean; onOpen: () => void; label: string }) {
  const leaf = (side: "left" | "right") => (
    <motion.div
      className="absolute top-0 h-full w-1/2 border-[3px] border-[#3b2a20] bg-[linear-gradient(90deg,#a8692f,#c4884a_45%,#a8692f)] shadow-inner"
      style={{ [side]: 0, transformOrigin: side === "left" ? "left center" : "right center", backfaceVisibility: "hidden" }}
      animate={{ rotateY: open ? (side === "left" ? -110 : 110) : 0 }}
      transition={{ duration: 0.9, ease: [0.4, 0, 0.2, 1] }}
    >
      {/* panels, glass, handle */}
      <div className="absolute inset-x-[14%] top-[8%] h-[30%] rounded-sm border-2 border-[#3b2a20] bg-[linear-gradient(135deg,#a9c7dc,#5f7f99)]" />
      <div className="absolute inset-x-[14%] top-[45%] h-[45%] rounded-sm border-2 border-[#3b2a20]/80 bg-[#b77a3c]" />
      <div className={`absolute top-[52%] h-[10%] w-[6%] rounded-full bg-[#FCBA35] ${side === "left" ? "right-[8%]" : "left-[8%]"}`} />
    </motion.div>
  )
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={label}
      className="group absolute z-30 cursor-pointer"
      style={{ left: pct(DOOR.x, 1600), top: pct(DOOR.y, 900), width: pct(DOOR.w, 1600), height: pct(DOOR.h, 900), perspective: "900px" }}
    >
      {/* warm light inside, revealed when the doors open */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_60%,#fff4d6,#f3c77a_55%,#8a5a2a)]" />
      {leaf("left")}
      {leaf("right")}
      {!open && (
        <span className="pointer-events-none absolute -top-12 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full border border-white/40 bg-black/60 px-4 py-1.5 text-sm font-semibold text-white backdrop-blur-md transition group-hover:bg-[#8B2346]">
          {label}
        </span>
      )}
      <span className="pointer-events-none absolute -inset-2 rounded-t-[40%] border-2 border-[#FCBA35]/0 transition group-hover:border-[#FCBA35]/80" />
    </button>
  )
}
