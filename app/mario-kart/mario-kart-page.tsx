"use client"

import { useState, useCallback, useMemo } from "react"
import dynamic from "next/dynamic"
import { motion, AnimatePresence } from "framer-motion"
import Image from "next/image"
import Link from "next/link"
import { Header } from "@/components/header"
import { Footer } from "@/components/footer"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { useLanguage } from "@/lib/language-context"
import { assetPath } from "@/lib/asset-path"
import {
  ArrowLeft,
  ChevronRight,
  Play,
  ExternalLink,
  FileSpreadsheet,
  Github,
  RotateCcw,
  Keyboard,
  Timer,
  Flag,
} from "lucide-react"
import { CHECKPOINTS, CHECKPOINT_FRACTIONS, DISTRICT_AT, LAP_METRES, METRES, SAMPLES, formatLapTime } from "./circuit"
import { WORLD_RECORDS } from "./records"

const KartRace = dynamic(() => import("@/components/three/kart-race"), {
  ssr: false,
  loading: () => <div className="flex h-full items-center justify-center bg-[#0b0d26] text-sm text-white/70">Chargement de New York…</div>,
})

const NY_RECORD = WORLD_RECORDS.find((r) => r.track.includes("New York"))!
const CP_DOTS = ["bg-[#ff3b6b]", "bg-[#ffd23f]", "bg-[#3dffa8]"]

export default function MarioKartPage() {
  const { t, language } = useLanguage()
  const fr = language === "fr"
  const [raceStarted, setRaceStarted] = useState(false)
  const [progress, setProgress] = useState(0)
  const [currentCheckpoint, setCurrentCheckpoint] = useState(-1)
  const [showContent, setShowContent] = useState(false)
  const [raceComplete, setRaceComplete] = useState(false)
  const [showEasterEgg, setShowEasterEgg] = useState(false)
  const [speed, setSpeed] = useState(0)
  const [lapTime, setLapTime] = useState(0)
  const [cubes, setCubes] = useState({ collected: 0, total: 24 })
  const [raceId, setRaceId] = useState(0)
  const [skipped, setSkipped] = useState(false)

  const contextLabel = t("mario.checkpoint.context")
  const demoLabel = t("mario.checkpoint.demo")
  const presentationLabel = t("mario.checkpoint.presentation")
  const checkpointLabels = useMemo(() => [contextLabel, demoLabel, presentationLabel], [contextLabel, demoLabel, presentationLabel])

  const handleProgress = useCallback((fraction: number, kmh: number, time: number) => {
    setProgress(fraction * 100)
    setSpeed(kmh)
    setLapTime(time)
  }, [])
  const handleCollect = useCallback((collected: number, total: number) => setCubes({ collected, total }), [])
  const handleCheckpoint = useCallback((index: number) => {
    setCurrentCheckpoint(index)
    setShowContent(true)
  }, [])
  const handleFinish = useCallback((time: number) => {
    setLapTime(time)
    setRaceComplete(true)
  }, [])

  const startRace = () => {
    setRaceStarted(true)
    setProgress(0)
    setCurrentCheckpoint(-1)
    setShowContent(false)
    setCubes({ collected: 0, total: 24 })
    setLapTime(0)
  }

  const continueRace = () => setShowContent(false)

  const restartRace = () => {
    setRaceStarted(false)
    setProgress(0)
    setCurrentCheckpoint(-1)
    setShowContent(false)
    setRaceComplete(false)
    setRaceId((id) => id + 1)
  }

  // HUD: where am I, what is next and how far (real metres along the streets)
  const sample = Math.min(SAMPLES - 1, Math.floor((progress / 100) * SAMPLES))
  const district = DISTRICT_AT[sample]
  const nextIndex = currentCheckpoint + 1
  const nextTarget = nextIndex < CHECKPOINTS.length ? CHECKPOINTS[nextIndex].index : SAMPLES
  const metresLeft = Math.max(0, Math.round((METRES[nextTarget] - METRES[sample]) / 10) * 10)
  const nextName = nextIndex < CHECKPOINTS.length ? `${nextIndex + 1} · ${checkpointLabels[nextIndex]}` : fr ? "Arrivée" : "Finish"
  const nextPlace = nextIndex < CHECKPOINTS.length ? CHECKPOINTS[nextIndex].place : "United Nations · 1 Av"
  const beatRecord = lapTime > 0 && lapTime < 81.472

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <Header />

      <main className="flex-1 pt-20">
        {/* Hero Section */}
        <section className="relative py-6 md:py-8">
          <div className="absolute inset-0 bg-gradient-to-b from-mario-red/10 via-transparent to-transparent" />

          <div className="container mx-auto px-4 relative z-10">
            <Link
              href="/"
              className="inline-flex items-center gap-2 text-muted-foreground hover:text-foreground transition-colors mb-4"
            >
              <ArrowLeft className="w-4 h-4" />
              {t("nav.home")}
            </Link>

            <div className="flex items-center gap-4 mb-3">
              <Image
                src={assetPath("/images/mario-icon.webp")}
                alt="Mario"
                width={40}
                height={40}
                className="w-10 h-10 object-contain"
              />
              <Badge className="bg-mario-red text-white">{t("mario.badge")}</Badge>
            </div>

            <h1 className="text-2xl md:text-4xl font-bold text-foreground mb-2">
              {t("mario.title")}
            </h1>
            <p className="text-muted-foreground text-sm md:text-base max-w-2xl">
              {t("mario.description")}
            </p>
          </div>
        </section>

        {/* Game Section */}
        <section className="container mx-auto px-4 pb-12">
          {raceStarted && !raceComplete && (
            <div className="mb-4">
              <div className="flex justify-between text-sm text-muted-foreground mb-2">
                <span>{fr ? "Départ · ONU" : "Start · UN"}</span>
                <span>{Math.round(progress)}%</span>
                <span>{fr ? "Arrivée" : "Finish"}</span>
              </div>
              <div className="h-3 bg-muted rounded-full relative">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#ff3b6b] via-[#ffd23f] to-[#3dffa8]"
                  style={{ width: `${progress}%` }}
                />
                {CHECKPOINT_FRACTIONS.map((f, i) => (
                  <div
                    key={i}
                    className={`absolute top-1/2 h-4 w-4 rounded-full border-2 transition-colors ${
                      currentCheckpoint >= i ? `${CP_DOTS[i]} border-white` : "bg-muted border-muted-foreground"
                    }`}
                    style={{ left: `${f * 100}%`, transform: "translate(-50%, -50%)" }}
                  >
                    <span className="absolute -bottom-6 left-1/2 -translate-x-1/2 text-xs whitespace-nowrap text-muted-foreground">
                      {checkpointLabels[i]}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {skipped ? (
            <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="mx-auto flex max-w-3xl flex-col gap-5">
              <div className="flex flex-wrap items-end justify-between gap-3 rounded-2xl bg-[#0b0d26] p-5 text-white shadow-xl">
                <div>
                  <div className="mb-2 inline-flex rounded-md bg-[#0b6b3a] px-2.5 py-1 text-[11px] font-bold text-white ring-2 ring-white/80">
                    {fr ? "Le projet en bref" : "The project at a glance"}
                  </div>
                  <h2 className="text-2xl font-black uppercase tracking-tight md:text-3xl">
                    Mario Kart <span className="text-[#ffd23f]">World Records</span>
                  </h2>
                </div>
                <Button onClick={() => setSkipped(false)} className="rounded-full bg-[#ffd23f] font-black text-[#14122a] hover:bg-[#ffe27a]">
                  <Play className="mr-2 h-4 w-4" />
                  {fr ? "Faire la course quand même" : "Race anyway"}
                </Button>
              </div>
              <ContextContent t={t} />
              <DemoContent t={t} />
              <PresentationContent t={t} />
            </motion.div>
          ) : !raceComplete ? (
            <div className={`relative h-[min(74vh,660px)] min-h-[440px] overflow-hidden rounded-2xl border border-white/10 bg-[#0b0d26] shadow-2xl ${raceStarted ? "mt-8" : ""}`}>
              <KartRace
                key={raceId}
                mode={raceStarted ? "race" : "attract"}
                paused={showContent}
                checkpointLabels={checkpointLabels}
                onProgress={handleProgress}
                onCollect={handleCollect}
                onCheckpoint={handleCheckpoint}
                onFinish={handleFinish}
              />

              {/* Start screen, over the live scene */}
              <AnimatePresence>
                {!raceStarted && (
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="absolute inset-0 flex flex-col justify-between bg-[linear-gradient(180deg,rgba(8,7,26,0.82)_0%,rgba(8,7,26,0.1)_38%,rgba(8,7,26,0.1)_62%,rgba(8,7,26,0.85)_100%)] p-5 md:p-8"
                  >
                    <div className="max-w-xl">
                      <div className="mb-3 inline-flex items-center gap-2 rounded-md bg-[#0b6b3a] px-2.5 py-1 text-[11px] font-bold tracking-wide text-white ring-2 ring-white/80">
                        1 Av → E 42 St → Times Sq → Central Park S
                      </div>
                      <h2 className="text-4xl font-black uppercase leading-[0.95] tracking-tight text-white drop-shadow-[0_0_18px_rgba(255,47,180,0.7)] md:text-6xl">
                        New York
                        <br />
                        <span className="text-[#ffd23f] drop-shadow-[0_0_18px_rgba(255,210,63,0.6)]">Night Run</span>
                      </h2>
                      <p className="mt-3 max-w-md text-sm text-white/85 md:text-base">
                        {fr
                          ? `Un tour de ${(LAP_METRES / 1000).toFixed(1).replace(".", ",")} km dans Midtown, de nuit. Ramasse les records du monde scrapés et passe les 3 étapes du projet.`
                          : `A ${(LAP_METRES / 1000).toFixed(1)} km night lap of Midtown. Grab the scraped world records and pass the 3 project stages.`}
                      </p>
                      <button
                        type="button"
                        onClick={() => setShowEasterEgg(true)}
                        className="mt-3 inline-flex cursor-default items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs font-semibold text-white/90 backdrop-blur"
                      >
                        <span className="h-2 w-2 rounded-full bg-[#4df3ff] shadow-[0_0_8px_#4df3ff]" />
                        {fr ? "Pilote : Scrapy, robot scrapeur" : "Driver: Scrapy, the scraping robot"}
                      </button>
                    </div>

                    <div className="flex flex-col items-center gap-3">
                      <Button
                        size="lg"
                        onClick={startRace}
                        className="rounded-full bg-[#ffd23f] px-8 py-6 text-lg font-black text-[#14122a] shadow-[0_0_30px_rgba(255,210,63,0.45)] hover:bg-[#ffe27a]"
                      >
                        <Play className="mr-2 h-5 w-5" />
                        {t("mario.startRace")}
                      </Button>
                      <button
                        type="button"
                        onClick={() => setSkipped(true)}
                        className="rounded-full border border-white/25 bg-black/30 px-4 py-1.5 text-xs font-semibold text-white/85 backdrop-blur transition hover:bg-white/15"
                      >
                        {fr ? "Passer la course → voir le projet" : "Skip the race → see the project"}
                      </button>
                      <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs text-white/75">
                        <span className="inline-flex items-center gap-1.5">
                          <Keyboard className="h-3.5 w-3.5" />
                          {fr ? "↑ / Z accélérer" : "↑ / W throttle"}
                        </span>
                        <span>{fr ? "↓ / S freiner" : "↓ / S brake"}</span>
                        <span>{fr ? "← → / Q D tourner" : "← → / A D steer"}</span>
                        <span>{fr ? "Maj / Espace + virage : drift" : "Shift / Space + turn: drift"}</span>
                        <span>{fr ? "conduite assistée incluse" : "driving assist included"}</span>
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* HUD */}
              {raceStarted && (
                <>
                  <div className="pointer-events-none absolute left-3 top-3 flex flex-col gap-2 text-white">
                    <div className="rounded-xl bg-black/45 px-3 py-2 backdrop-blur">
                      <span className="text-2xl font-black tabular-nums">{speed}</span>
                      <span className="ml-1 text-xs font-semibold text-white/70">km/h</span>
                    </div>
                    <div className="flex items-center gap-1.5 rounded-xl bg-black/45 px-3 py-2 text-sm font-bold tabular-nums backdrop-blur">
                      <Timer className="h-3.5 w-3.5 text-white/70" />
                      {formatLapTime(lapTime)}
                    </div>
                    <div className="rounded-xl bg-black/45 px-3 py-2 text-xs font-semibold backdrop-blur">
                      <span className="mr-1 inline-block h-2.5 w-2.5 rotate-45 bg-cyan-300" />
                      {fr ? "Records scrapés" : "Records scraped"} : <span className="tabular-nums">{cubes.collected}/{cubes.total}</span>
                    </div>
                  </div>
                  <div className="pointer-events-none absolute left-1/2 top-3 hidden -translate-x-1/2 rounded-md bg-[#0b6b3a] px-3 py-1 text-xs font-bold text-white ring-2 ring-white/80 sm:block">
                    {district}
                  </div>
                  <div className="pointer-events-none absolute right-3 top-3 rounded-xl bg-black/45 px-3 py-2 text-right text-white backdrop-blur">
                    <div className="flex items-center justify-end gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-white/65">
                      <Flag className="h-3 w-3" />
                      {fr ? "Prochaine étape" : "Next stop"}
                    </div>
                    <div className="text-sm font-black">{nextName}</div>
                    <div className="text-xs text-white/75">
                      {nextPlace} · <span className="tabular-nums">{metresLeft} m</span>
                    </div>
                  </div>
                </>
              )}

              {/* Checkpoint content */}
              <AnimatePresence>
                {showContent && (
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="absolute inset-0 z-10 flex items-start justify-center overflow-y-auto bg-black/40 p-3 backdrop-blur-sm sm:p-6"
                  >
                    <motion.div initial={{ y: 30, scale: 0.97 }} animate={{ y: 0, scale: 1 }} exit={{ y: 20 }} className="w-full max-w-3xl">
                      {currentCheckpoint === 0 && <ContextContent t={t} onContinue={continueRace} />}
                      {currentCheckpoint === 1 && <DemoContent t={t} onContinue={continueRace} />}
                      {currentCheckpoint === 2 && <PresentationContent t={t} onContinue={continueRace} />}
                    </motion.div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          ) : (
            <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="mx-auto max-w-xl py-10 text-center">
              <div className="mb-5 inline-flex h-20 w-20 items-center justify-center rounded-full bg-[#ffd23f]/20">
                <Flag className="h-9 w-9 text-[#ffd23f]" />
              </div>
              <h2 className="mb-2 text-2xl font-bold text-foreground">{t("mario.raceComplete")}</h2>
              <p className="mb-6 text-muted-foreground">{t("mario.raceCompleteDesc")}</p>
              <div className="mb-6 grid gap-3 text-left sm:grid-cols-2">
                <div className="rounded-2xl border border-border bg-card p-4">
                  <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{fr ? "Ton tour" : "Your lap"}</div>
                  <div className="text-3xl font-black tabular-nums text-foreground">{formatLapTime(lapTime)}</div>
                  <div className="text-xs text-muted-foreground">
                    {fr ? "Records scrapés" : "Records scraped"} : {cubes.collected}/{cubes.total}
                  </div>
                </div>
                <div className="rounded-2xl border border-border bg-card p-4">
                  <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    {fr ? "Record du monde · Tour New York Minute" : "World record · Tour New York Minute"}
                  </div>
                  <div className="text-3xl font-black tabular-nums text-foreground">{NY_RECORD.time}</div>
                  <div className="text-xs text-muted-foreground">
                    {NY_RECORD.player} ({NY_RECORD.nation}) · MK8 Deluxe 150cc · mkwrs.com
                  </div>
                </div>
              </div>
              {beatRecord && (
                <p className="mb-6 text-sm text-muted-foreground">
                  {fr
                    ? "Plus rapide que le record du monde… bon, sans objets ni adversaires, et en conduite assistée."
                    : "Faster than the world record… well, with no items, no rivals and driving assist."}
                </p>
              )}
              <div className="flex flex-col justify-center gap-3 sm:flex-row">
                <Button onClick={restartRace} variant="outline" className="w-full sm:w-auto">
                  <RotateCcw className="mr-2 h-4 w-4" />
                  {t("mario.replay")}
                </Button>
                <Button asChild className="w-full bg-mario-red text-white hover:bg-mario-red/90 sm:w-auto">
                  <a href="https://github.com/aperichon-oss/Projet-Mario-Kart" target="_blank" rel="noopener noreferrer">
                    <Github className="mr-2 h-4 w-4" />
                    {t("mario.viewGithub")}
                  </a>
                </Button>
              </div>
            </motion.div>
          )}
        </section>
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
              className="relative max-w-md rounded-2xl border border-mario-red/30 bg-card p-5 pr-28 shadow-2xl"
              onClick={(event) => event.stopPropagation()}
            >
                <img
                  src={assetPath("/images/easter-eggs/personnage-easteregg.webp")}
                  alt=""
                  aria-hidden="true"
                  className="pointer-events-none absolute bottom-full right-3 z-10 w-36 translate-y-[15px]"
                />
              <h3 className="mb-2 text-lg font-bold text-foreground">Easter egg - Mario Kart</h3>
              <div className="space-y-2 text-sm leading-relaxed text-muted-foreground">
                <p><strong>{language === "fr" ? "Stack/imports :" : "Stack/imports:"}</strong> {language === "fr" ? "le circuit est en Three.js (`@react-three/fiber`, `drei`), chargé avec `next/dynamic` sans SSR; le kart-taxi et son pilote, Scrapy le robot scrapeur, sont modélisés en primitives 3D." : "the circuit uses Three.js (`@react-three/fiber`, `drei`), loaded with `next/dynamic` without SSR; the taxi kart and its driver, Scrapy the scraping robot, are modelled from 3D primitives."}</p>
                <p><strong>{language === "fr" ? "États clés :" : "Key states:"}</strong> {language === "fr" ? "la position, le cap et la vitesse du kart vivent dans un `useRef` mis à jour dans `useFrame` (sans re-render); la page ne reçoit que la progression, la vitesse et les checkpoints." : "kart position, heading and speed live in a `useRef` updated inside `useFrame` (no re-render); the page only receives progress, speed and checkpoints."}</p>
                <p><strong>{language === "fr" ? "Interaction :" : "Interaction:"}</strong> {language === "fr" ? "le tracé suit les vraies rues de Midtown (42nd St, Times Square, Central Park South, 1st Av) sur la grille réelle de Manhattan; ~1 500 immeubles générés sur les vrais blocs puis fusionnés en quelques draw calls, plus les monuments (Chrysler, Grand Central, The Plaza, ONU…)." : "the route follows real Midtown streets (42nd St, Times Square, Central Park South, 1st Av) on the actual Manhattan grid; ~1,500 buildings generated on the real blocks and merged into a few draw calls, plus landmarks (Chrysler, Grand Central, The Plaza, the UN…)."}</p>
                <p><strong>{language === "fr" ? "Astuce :" : "Main trick:"}</strong> {language === "fr" ? "les écrans géants affichent les vrais records mondiaux 150cc (mkwrs.com, relevés le 29/11/2026), redessinés en canvas toutes les 3,5 s; la conduite assistée oriente le kart vers la route à venir; drift + mini-turbo, et toute la bande-son (musique originale, moteur, crissements) est synthétisée en Web Audio, sans fichier." : "the giant screens show the real 150cc world records (mkwrs.com, read on 2026-11-29), redrawn on canvas every 3.5 s; driving assist steers the kart towards the road ahead; drift + mini-turbo, and the whole soundtrack (original music, engine, tyre screech) is synthesised with Web Audio, no files."}</p>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
      
      <Footer />
    </div>
  )
}

// Content Components
function ContextContent({ t, onContinue }: { t: (key: string) => string; onContinue?: () => void }) {
  return (
    <Card className="p-6 bg-card border-mario-red/30">
      <div className="flex items-center gap-3 mb-4">
        <div className="w-10 h-10 rounded-full bg-mario-red/20 flex items-center justify-center">
          <span className="text-lg font-bold text-mario-red">1</span>
        </div>
        <h3 className="text-xl font-bold text-foreground">{t("mario.context.title")}</h3>
      </div>
      
      <p className="text-muted-foreground mb-4">{t("mario.context.description")}</p>
      
      <ul className="space-y-2 mb-6">
        <li className="flex items-start gap-2">
          <ChevronRight className="w-4 h-4 text-mario-red mt-1 flex-shrink-0" />
          <span className="text-foreground">{t("mario.context.detail1")}</span>
        </li>
        <li className="flex items-start gap-2">
          <ChevronRight className="w-4 h-4 text-mario-red mt-1 flex-shrink-0" />
          <span className="text-foreground">{t("mario.context.detail2")}</span>
        </li>
        <li className="flex items-start gap-2">
          <ChevronRight className="w-4 h-4 text-mario-red mt-1 flex-shrink-0" />
          <span className="text-foreground">{t("mario.context.detail3")}</span>
        </li>
      </ul>

      <div className="flex flex-wrap gap-2 mb-6">
        {["Python", "BeautifulSoup", "Requests"].map((tech) => (
          <Badge key={tech} variant="outline" className="border-mario-blue text-mario-blue">
            {tech}
          </Badge>
        ))}
      </div>
      
      {onContinue && (
        <Button onClick={onContinue} className="bg-mario-red hover:bg-mario-red/90 text-white">
          {t("mario.continue")}
          <ChevronRight className="w-4 h-4 ml-2" />
        </Button>
      )}
    </Card>
  )
}

function DemoContent({ t, onContinue }: { t: (key: string) => string; onContinue?: () => void }) {
  return (
    <Card className="p-6 bg-card border-mario-yellow/30">
      <div className="flex items-center gap-3 mb-4">
        <div className="w-10 h-10 rounded-full bg-mario-yellow/20 flex items-center justify-center">
          <span className="text-lg font-bold text-mario-yellow">2</span>
        </div>
        <h3 className="text-xl font-bold text-foreground">{t("mario.demo.title")}</h3>
      </div>
      
      <p className="text-muted-foreground mb-4">{t("mario.demo.description")}</p>
      
      {/* Video */}
      <div className="relative aspect-video mb-4 rounded-lg overflow-hidden bg-black">
        <video 
          src={assetPath("/videos/mario-kart-demo.mp4")} 
          controls 
          className="w-full h-full object-contain"
          poster={assetPath("/images/mario-icon.webp")}
        >
          Your browser does not support the video tag.
        </video>
      </div>

      <div className="flex items-center gap-2 p-3 bg-mario-green/10 rounded-lg mb-6">
        <FileSpreadsheet className="w-5 h-5 text-mario-green" />
        <span className="text-foreground">{t("mario.demo.csvOutput")}</span>
      </div>
      
      {onContinue && (
        <Button onClick={onContinue} className="bg-mario-yellow hover:bg-mario-yellow/90 text-black">
          {t("mario.continue")}
          <ChevronRight className="w-4 h-4 ml-2" />
        </Button>
      )}
    </Card>
  )
}

function PresentationContent({ t, onContinue }: { t: (key: string) => string; onContinue?: () => void }) {
  return (
    <Card className="p-6 bg-card border-mario-green/30">
      <div className="flex items-center gap-3 mb-4">
        <div className="w-10 h-10 rounded-full bg-mario-green/20 flex items-center justify-center">
          <span className="text-lg font-bold text-mario-green">3</span>
        </div>
        <h3 className="text-xl font-bold text-foreground">{t("mario.presentation.title")}</h3>
      </div>
      
      <p className="text-muted-foreground mb-4">{t("mario.presentation.description")}</p>
      
      {/* Canva Embed */}
      <div className="relative aspect-video mb-6 rounded-lg overflow-hidden bg-muted">
        <iframe
          src="https://www.canva.com/design/DAG2bg_YYyc/fC8KOg4yLi4X-3XNwipbNg/view?embed"
          className="w-full h-full"
          allowFullScreen
        />
      </div>

      <div className="flex flex-col gap-3 sm:flex-row">
        {onContinue && (
          <Button onClick={onContinue} className="w-full bg-mario-green hover:bg-mario-green/90 text-white sm:w-auto">
            {t("mario.finish")}
            <ChevronRight className="w-4 h-4 ml-2" />
          </Button>
        )}
        <Button asChild variant="outline" className="w-full sm:w-auto">
          <a 
            href="https://www.canva.com/design/DAG2bg_YYyc/fC8KOg4yLi4X-3XNwipbNg/view" 
            target="_blank" 
            rel="noopener noreferrer"
          >
            <ExternalLink className="w-4 h-4 mr-2" />
            {t("mario.presentation.view")}
          </a>
        </Button>
        <Button asChild variant="outline" className="w-full sm:w-auto">
          <a 
            href="https://github.com/aperichon-oss/Projet-Mario-Kart" 
            target="_blank" 
            rel="noopener noreferrer"
          >
            <Github className="w-4 h-4 mr-2" />
            {t("mario.viewGithub")}
          </a>
        </Button>
      </div>
    </Card>
  )
}
