/* How the other "players" read your drawing.
   There is no AI here (the portfolio is a static site): the drawing is analysed
   locally — how much of the page is covered, its main colour, how many colours,
   its overall shape — and a guess is picked from banks that match those clues.
   So the same prompt gets different answers depending on what you actually draw. */

import type { Hue, ReferenceDrawing } from "./drawings"

export type DrawingStats = {
  coverage: number // 0..1 share of the page that is painted
  hue: Hue | null // dominant colour family
  colorCount: number // number of colour families used
  aspect: number // bounding box width / height
}

type Lang = "fr" | "en"
type Bank = { fr: string[]; en: string[] }

const HUE_BANK: Record<Hue, Bank> = {
  pink: {
    fr: ["un flamant rose qui fait la sieste", "un chewing-gum géant", "un cochon qui fait du yoga", "une barbe à papa en fuite"],
    en: ["a flamingo taking a nap", "a giant bubble gum", "a pig doing yoga", "a runaway candy floss"],
  },
  orange: {
    fr: ["un renard qui a perdu ses clés", "une citrouille vexée", "un coucher de soleil en grève", "une carotte très motivée"],
    en: ["a fox who lost his keys", "an offended pumpkin", "a sunset on strike", "a very motivated carrot"],
  },
  yellow: {
    fr: ["un soleil qui s'ennuie", "un poussin au réveil", "une omelette philosophe", "une banane en vacances"],
    en: ["a bored sun", "a chick just waking up", "a philosophical omelette", "a banana on holiday"],
  },
  green: {
    fr: ["un brocoli de compétition", "une grenouille en réunion", "un cactus qui veut un câlin", "un dinosaure très poli"],
    en: ["a competition broccoli", "a frog in a meeting", "a cactus that wants a hug", "a very polite dinosaur"],
  },
  turquoise: {
    fr: ["une baleine en vacances", "une piscine vue d'un avion", "un yéti qui a froid", "une méduse qui danse"],
    en: ["a whale on holiday", "a pool seen from a plane", "a cold yeti", "a dancing jellyfish"],
  },
  violet: {
    fr: ["une aubergine très élégante", "un dragon timide", "un parapluie de sorcière", "une prune qui a des ambitions"],
    en: ["a very elegant aubergine", "a shy dragon", "a witch's umbrella", "a plum with ambitions"],
  },
  dark: {
    fr: ["un chat noir la nuit (on ne voit rien)", "une araignée qui fait du jogging", "un réseau de neurones fatigué", "mon café du lundi"],
    en: ["a black cat at night (can't see a thing)", "a spider out jogging", "a tired neural network", "my Monday coffee"],
  },
  brown: {
    fr: ["un croissant mal réveillé", "un ours qui hiberne mal", "une tartine tombée côté confiture", "une pomme de terre héroïque"],
    en: ["a croissant that woke up wrong", "a bear failing to hibernate", "toast that fell jam-side down", "a heroic potato"],
  },
  white: {
    fr: ["un fantôme timide", "un nuage qui se cache", "un mouton sans laine"],
    en: ["a shy ghost", "a hiding cloud", "a sheep with no wool"],
  },
}

const EMPTY: Bank = {
  fr: ["une page blanche… c'est de l'art conceptuel ?", "un ours polaire dans la neige", "le Wi-Fi quand on en a besoin"],
  en: ["a blank page… is it conceptual art?", "a polar bear in the snow", "the Wi-Fi when you need it"],
}
const MESSY: Bank = {
  fr: ["un plat de spaghettis vu du dessus", "une tempête dans un verre d'eau", "le bureau d'un développeur un vendredi", "un chat qui a joué avec la pelote"],
  en: ["a plate of spaghetti seen from above", "a storm in a teacup", "a developer's desk on a Friday", "a cat that played with the yarn"],
}
const WIDE: Bank = {
  fr: ["un serpent qui fait une sieste", "un train très en retard", "une baguette de 2 mètres"],
  en: ["a snake taking a nap", "a very late train", "a 2-metre baguette"],
}
const TALL: Bank = {
  fr: ["une girafe qui regarde en haut", "une fusée qui hésite", "la tour Eiffel version dessert"],
  en: ["a giraffe looking up", "a hesitant rocket", "the Eiffel Tower, dessert edition"],
}
const COLORFUL: Bank = {
  fr: ["une licorne qui a éternué", "un perroquet en soirée", "la palette d'un peintre énervé"],
  en: ["a unicorn that sneezed", "a parrot at a party", "an angry painter's palette"],
}

function pick(bank: Bank, lang: Lang, random: () => number) {
  const list = bank[lang]
  return list[Math.floor(random() * list.length)]
}

/** Analyse a drawing canvas: coverage, dominant colour family, colours used, shape. */
export function analyzeCanvas(canvas: HTMLCanvasElement): DrawingStats {
  const ctx = canvas.getContext("2d")
  if (!ctx) return { coverage: 0, hue: null, colorCount: 0, aspect: 1 }
  const { width, height } = canvas
  const data = ctx.getImageData(0, 0, width, height).data
  const counts = new Map<Hue, number>()
  let painted = 0
  let minX = width, minY = height, maxX = 0, maxY = 0
  const step = 2 // sample every other pixel
  for (let y = 0; y < height; y += step) {
    for (let x = 0; x < width; x += step) {
      const i = (y * width + x) * 4
      if (data[i + 3] < 40) continue
      painted++
      minX = Math.min(minX, x)
      maxX = Math.max(maxX, x)
      minY = Math.min(minY, y)
      maxY = Math.max(maxY, y)
      const hue = classify(data[i], data[i + 1], data[i + 2])
      counts.set(hue, (counts.get(hue) ?? 0) + 1)
    }
  }
  const total = (width / step) * (height / step)
  const ranked = [...counts.entries()].sort((a, b) => b[1] - a[1])
  // ignore the outline colour when another colour is present (people draw outlines in dark)
  const dominant = ranked.find(([hue]) => hue !== "dark")?.[0] ?? ranked[0]?.[0] ?? null
  const significant = ranked.filter(([, n]) => n > painted * 0.06).length
  return {
    coverage: painted / total,
    hue: dominant,
    colorCount: significant,
    aspect: painted ? (maxX - minX + 1) / (maxY - minY + 1) : 1,
  }
}

function classify(r: number, g: number, b: number): Hue {
  const max = Math.max(r, g, b) / 255
  const min = Math.min(r, g, b) / 255
  const l = (max + min) / 2
  const d = max - min
  const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1))
  if (l < 0.22) return "dark"
  if (s < 0.18) return l > 0.8 ? "white" : "dark"
  let h = 0
  const rn = r / 255, gn = g / 255, bn = b / 255
  if (max === rn) h = ((gn - bn) / d) % 6
  else if (max === gn) h = (bn - rn) / d + 2
  else h = (rn - gn) / d + 4
  h = (h * 60 + 360) % 360
  if (h >= 15 && h < 45) return l < 0.42 ? "brown" : "orange"
  if (h >= 45 && h < 70) return "yellow"
  if (h >= 70 && h < 165) return "green"
  if (h >= 165 && h < 250) return "turquoise"
  if (h >= 250 && h < 295) return "violet"
  return "pink" // magenta, pink and red
}

/** Choose what the next player "understood", based on the drawing's clues. */
export function guessFor(reference: ReferenceDrawing, stats: DrawingStats, lang: Lang, random: () => number = Math.random) {
  const name = lang === "fr" ? reference.name.toLowerCase() : reference.nameEn.toLowerCase()
  if (stats.coverage < 0.004) return { text: pick(EMPTY, lang, random), correct: false }
  // a recognisable drawing in the right colour: sometimes they get it!
  if (stats.hue === reference.mainHue && stats.coverage > 0.03 && stats.coverage < 0.55 && random() < 0.35) {
    return { text: lang === "fr" ? `${name} ! …je crois ?` : `${name}! …I think?`, correct: true }
  }
  if (stats.coverage > 0.55) return { text: pick(MESSY, lang, random), correct: false }
  if (stats.aspect > 2.2 && random() < 0.6) return { text: pick(WIDE, lang, random), correct: false }
  if (stats.aspect < 0.45 && random() < 0.6) return { text: pick(TALL, lang, random), correct: false }
  if (stats.colorCount >= 4 && random() < 0.5) return { text: pick(COLORFUL, lang, random), correct: false }
  return { text: pick(HUE_BANK[stats.hue ?? "dark"], lang, random), correct: false }
}
