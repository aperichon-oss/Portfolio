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
  Keyboard
} from "lucide-react"
import marioTrack from "@/public/images/mario-track.webp"
import marioKartCharacter from "@/public/images/mario-kart-character-cropped.webp"

const KartRace = dynamic(() => import("@/components/three/kart-race"), {
  ssr: false,
  loading: () => <div className="flex h-full items-center justify-center bg-sky-300/20 text-sm text-white/70">Chargement du circuit…</div>,
})

export default function MarioKartPage() {
  const { t, language } = useLanguage()
  const [raceStarted, setRaceStarted] = useState(false)
  const [progress, setProgress] = useState(0) // 0-100 horizontal progress
  const [currentCheckpoint, setCurrentCheckpoint] = useState(-1)
  const [showContent, setShowContent] = useState(false)
  const [raceComplete, setRaceComplete] = useState(false)
  const [showEasterEgg, setShowEasterEgg] = useState(false)
  const [speed, setSpeed] = useState(0)
  const [cubes, setCubes] = useState({ collected: 0, total: 24 })
  const [raceId, setRaceId] = useState(0)

  const CHECKPOINT_POSITIONS = [25, 55, 85] // % of the lap, matches the 3D gates

  const contextLabel = t("mario.checkpoint.context")
  const demoLabel = t("mario.checkpoint.demo")
  const presentationLabel = t("mario.checkpoint.presentation")
  const checkpointLabels = useMemo(() => [contextLabel, demoLabel, presentationLabel], [contextLabel, demoLabel, presentationLabel])

  const handleProgress = useCallback((fraction: number, kmh: number) => {
    setProgress(fraction * 100)
    setSpeed(kmh)
  }, [])
  const handleCollect = useCallback((collected: number, total: number) => setCubes({ collected, total }), [])
  const handleCheckpoint = useCallback((index: number) => {
    setCurrentCheckpoint(index)
    setShowContent(true)
  }, [])
  const handleFinish = useCallback(() => setRaceComplete(true), [])

  const startRace = () => {
    setRaceStarted(true)
    setProgress(0)
    setCurrentCheckpoint(-1)
    setShowContent(false)
    setCubes({ collected: 0, total: 24 })
    setRaceId((id) => id + 1)
  }

  const continueRace = () => {
    setShowContent(false)
  }

  const restartRace = () => {
    setRaceStarted(false)
    setProgress(0)
    setCurrentCheckpoint(-1)
    setShowContent(false)
    setRaceComplete(false)
  }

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
          {/* Start Screen */}
          <AnimatePresence>
            {!raceStarted && (
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
                className="flex flex-col items-center justify-center py-12"
              >
                {/* Mario Kart Preview */}
                <div className="relative mb-8 w-full max-w-4xl">
                  <div className="relative overflow-hidden rounded-2xl border border-white/10 shadow-2xl">
                    <Image
                      src={marioTrack}
                      alt="Mario Kart track preview"
                      priority
                      className="block h-auto w-full"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/20 via-transparent to-transparent" />
                    <div className="absolute bottom-[1.6%] left-1/2 -translate-x-1/2 rounded-full bg-black/55 px-4 py-1 text-[10px] font-semibold text-white shadow-lg backdrop-blur-sm sm:text-xs">
                      <span>{language === "fr" ? "New York · circuit 3D" : "New York · 3D circuit"}</span>
                      <span className="mx-3 text-white/45">|</span>
                      <span>{language === "fr" ? "Pilote ton kart" : "Drive your kart"}</span>
                    </div>
                    <motion.div
                      className="absolute left-[3%] top-[74%] w-24 -translate-y-1/2 drop-shadow-[0_6px_7px_rgba(0,0,0,0.45)] sm:w-32"
                      animate={{ x: [0, 8, 0], y: [0, -2, 0] }}
                      transition={{ duration: 1.2, repeat: Infinity }}
                    >
                      <Image
                        src={marioKartCharacter}
                        alt="Mario in his kart"
                        className="h-auto w-full"
                      />
                      <button
                        type="button"
                        aria-label="Mario Kart insight"
                        onClick={(event) => {
                          event.stopPropagation()
                          setShowEasterEgg(true)
                        }}
                        className="absolute inset-0 cursor-default opacity-0"
                      />
                    </motion.div>
                  </div>
                </div>
                
                <Button
                  size="lg"
                  onClick={startRace}
                  className="bg-mario-red hover:bg-mario-red/90 text-white text-lg px-8 py-6 rounded-full shadow-lg shadow-mario-red/30"
                >
                  <Play className="w-5 h-5 mr-2" />
                  {t("mario.startRace")}
                </Button>

                <div className="mt-6 flex flex-col items-center gap-2 text-muted-foreground">
                  <div className="flex items-center gap-2">
                    <Keyboard className="w-4 h-4" />
                    <span className="text-sm">{t("mario.controls")}</span>
                  </div>
                  <div className="flex items-center gap-4 text-xs">
                    <span>{language === "fr" ? "↑ / Z : accélérer" : "↑ / W: throttle"}</span>
                    <span>{language === "fr" ? "↓ / S : freiner" : "↓ / S: brake"}</span>
                    <span>{language === "fr" ? "← → / Q D : tourner" : "← → / A D: steer"}</span>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Racing View */}
          {raceStarted && (
            <div className="relative">
              {/* Progress bar with checkpoints */}
              <div className="mb-4">
                <div className="flex justify-between text-sm text-muted-foreground mb-2">
                  <span>{language === "fr" ? "Départ" : "Start"}</span>
                  <span>{Math.round(progress)}%</span>
                  <span>{language === "fr" ? "Arrivée" : "Finish"}</span>
                </div>
                <div className="h-3 bg-muted rounded-full overflow-hidden relative">
                  <motion.div
                    className="h-full bg-gradient-to-r from-mario-red via-mario-yellow to-mario-green"
                    style={{ width: `${progress}%` }}
                  />
                  {/* Checkpoint markers */}
                  {CHECKPOINT_POSITIONS.map((pos, i) => (
                    <div
                      key={i}
                      className={`absolute top-1/2 -translate-y-1/2 w-4 h-4 rounded-full border-2 transition-colors ${
                        progress >= pos 
                          ? "bg-mario-green border-white" 
                          : "bg-muted border-muted-foreground"
                      }`}
                      style={{ left: `${pos}%`, transform: "translate(-50%, -50%)" }}
                    >
                      <span className="absolute -bottom-6 left-1/2 -translate-x-1/2 text-xs whitespace-nowrap">
                        {i === 0 ? t("mario.checkpoint.context") : i === 1 ? t("mario.checkpoint.demo") : t("mario.checkpoint.presentation")}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* 3D circuit */}
              {!raceComplete && (
                <div className="relative mt-8 h-[min(72vh,640px)] overflow-hidden rounded-2xl border border-white/10 shadow-2xl">
                  <KartRace
                    key={raceId}
                    paused={showContent}
                    checkpointLabels={checkpointLabels}
                    onProgress={handleProgress}
                    onCollect={handleCollect}
                    onCheckpoint={handleCheckpoint}
                    onFinish={handleFinish}
                  />

                  {/* HUD */}
                  <div className="pointer-events-none absolute left-3 top-3 flex flex-col gap-2 text-white">
                    <div className="rounded-xl bg-black/45 px-3 py-2 backdrop-blur">
                      <span className="text-2xl font-black tabular-nums">{speed}</span>
                      <span className="ml-1 text-xs font-semibold text-white/70">km/h</span>
                    </div>
                    <div className="rounded-xl bg-black/45 px-3 py-2 text-xs font-semibold backdrop-blur">
                      <span className="mr-1 inline-block h-2.5 w-2.5 rotate-45 bg-cyan-300" />
                      {language === "fr" ? "Records scrapés" : "Records scraped"} :{" "}
                      <span className="tabular-nums">{cubes.collected}/{cubes.total}</span>
                    </div>
                  </div>
                  <div className="pointer-events-none absolute right-3 top-3 hidden rounded-xl bg-black/45 px-3 py-2 text-xs text-white/85 backdrop-blur md:block">
                    {language === "fr" ? "↑ accélérer · ↓ freiner · ← → tourner" : "↑ throttle · ↓ brake · ← → steer"}
                  </div>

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
              )}

              {/* Race Complete */}
              {raceComplete && (
                <motion.div
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="text-center py-12"
                >
                  <div className="inline-flex items-center justify-center w-20 h-20 rounded-full bg-mario-green/20 mb-6">
                    <Image 
                      src={assetPath("/images/mario-icon.webp")} 
                      alt="Mario" 
                      width={48} 
                      height={48}
                      className="w-12 h-12 object-contain"
                    />
                  </div>
                  <h2 className="text-2xl font-bold text-foreground mb-2">{t("mario.raceComplete")}</h2>
                  <p className="text-muted-foreground mb-6">{t("mario.raceCompleteDesc")}</p>
                  <div className="flex flex-col gap-3 justify-center sm:flex-row">
                    <Button
                      onClick={restartRace}
                      variant="outline"
                      className="w-full sm:w-auto"
                    >
                      <RotateCcw className="w-4 h-4 mr-2" />
                      {t("mario.replay")}
                    </Button>
                    <Button asChild className="w-full bg-mario-red hover:bg-mario-red/90 text-white sm:w-auto">
                      <a href="https://github.com/aperichon-oss/Projet-Mario-Kart" target="_blank" rel="noopener noreferrer">
                        <Github className="w-4 h-4 mr-2" />
                        {t("mario.viewGithub")}
                      </a>
                    </Button>
                  </div>
                </motion.div>
              )}
            </div>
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
                <p><strong>{language === "fr" ? "Stack/imports :" : "Stack/imports:"}</strong> {language === "fr" ? "le circuit est en Three.js (`@react-three/fiber`, `drei`), chargé avec `next/dynamic` sans SSR; le kart et la pilote sont modélisés en primitives 3D." : "the circuit uses Three.js (`@react-three/fiber`, `drei`), loaded with `next/dynamic` without SSR; the kart and driver are modelled from 3D primitives."}</p>
                <p><strong>{language === "fr" ? "États clés :" : "Key states:"}</strong> {language === "fr" ? "la position, le cap et la vitesse du kart vivent dans un `useRef` mis à jour dans `useFrame` (sans re-render); la page ne reçoit que la progression, la vitesse et les checkpoints." : "kart position, heading and speed live in a `useRef` updated inside `useFrame` (no re-render); the page only receives progress, speed and checkpoints."}</p>
                <p><strong>{language === "fr" ? "Interaction :" : "Interaction:"}</strong> {language === "fr" ? "un circuit façon Manhattan (courbe Catmull-Rom fermée) bordé de gratte-ciel générés procéduralement : fenêtres en texture canvas répétée via les UV, châteaux d'eau, taxis, lampadaires." : "a Manhattan-style circuit (closed Catmull-Rom curve) lined with procedurally generated skyscrapers: canvas window textures repeated through UVs, water towers, taxis, street lamps."}</p>
                <p><strong>{language === "fr" ? "Astuce :" : "Main trick:"}</strong> {language === "fr" ? "les écrans géants affichent les vrais records mondiaux 150cc (mkwrs.com, relevés le 29/11/2026), redessinés en canvas toutes les 3,5 s; la conduite assistée oriente le kart vers la route à venir." : "the giant screens show the real 150cc world records (mkwrs.com, read on 2026-11-29), redrawn on canvas every 3.5 s; driving assist steers the kart towards the road ahead."}</p>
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
function ContextContent({ t, onContinue }: { t: (key: string) => string; onContinue: () => void }) {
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
      
      <Button onClick={onContinue} className="bg-mario-red hover:bg-mario-red/90 text-white">
        {t("mario.continue")}
        <ChevronRight className="w-4 h-4 ml-2" />
      </Button>
    </Card>
  )
}

function DemoContent({ t, onContinue }: { t: (key: string) => string; onContinue: () => void }) {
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
      
      <Button onClick={onContinue} className="bg-mario-yellow hover:bg-mario-yellow/90 text-black">
        {t("mario.continue")}
        <ChevronRight className="w-4 h-4 ml-2" />
      </Button>
    </Card>
  )
}

function PresentationContent({ t, onContinue }: { t: (key: string) => string; onContinue: () => void }) {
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
        <Button onClick={onContinue} className="w-full bg-mario-green hover:bg-mario-green/90 text-white sm:w-auto">
          {t("mario.finish")}
          <ChevronRight className="w-4 h-4 ml-2" />
        </Button>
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
