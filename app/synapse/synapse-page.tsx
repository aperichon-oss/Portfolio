"use client"

import { useEffect, useRef, useState } from "react"
import { motion, AnimatePresence } from "framer-motion"
import Link from "next/link"
import { Header } from "@/components/header"
import { Footer } from "@/components/footer"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { useLanguage } from "@/lib/language-context"
import dynamic from "next/dynamic"
import SynapseBook from "@/components/synapse-book"

const LibraryScene = dynamic(() => import("@/components/three/library-scene"), {
  ssr: false,
  loading: () => <div className="flex h-full items-center justify-center bg-[#2a1d14] text-sm text-amber-200/70">Chargement de la bibliothèque…</div>,
})
import { assetPath } from "@/lib/asset-path"
import { 
  Brain,
  Search,
  MessageSquare,
  Bot,
  Github,
  FileText,
  ArrowLeft,
  Database,
  Cpu,
  Zap,
  ChevronLeft,
  ChevronRight,
  PlayCircle
} from "lucide-react"

interface Neuron {
  x: number
  y: number
  radius: number
  pulsePhase: number
  connections: number[]
}

interface Impulse {
  fromIndex: number
  toIndex: number
  progress: number
  speed: number
}

const backendStack = [
  { name: "Python", color: "bg-gradient-to-r from-amber-800/20 to-yellow-700/20 text-amber-900 border border-amber-800/20" },
  { name: "FastAPI", color: "bg-gradient-to-r from-yellow-800/20 to-amber-600/20 text-amber-900 border border-amber-800/20" },
  { name: "LangChain", color: "bg-gradient-to-r from-amber-800/20 to-yellow-700/20 text-amber-900 border border-amber-800/20" },
  { name: "OpenAI", color: "bg-gradient-to-r from-yellow-800/20 to-amber-600/20 text-amber-900 border border-amber-800/20" },
  { name: "PyMuPDF", color: "bg-gradient-to-r from-amber-800/20 to-yellow-700/20 text-amber-900 border border-amber-800/20" },
]

const ragStack = [
  { name: "FAISS", color: "bg-gradient-to-r from-yellow-800/20 to-amber-600/20 text-amber-900 border border-amber-800/20" },
  { name: "BM25", color: "bg-gradient-to-r from-amber-800/20 to-yellow-700/20 text-amber-900 border border-amber-800/20" },
  { name: "Embeddings", color: "bg-gradient-to-r from-yellow-800/20 to-amber-600/20 text-amber-900 border border-amber-800/20" },
  { name: "MMR", color: "bg-gradient-to-r from-amber-800/20 to-yellow-700/20 text-amber-900 border border-amber-800/20" },
  { name: "Sentence Transformers", color: "bg-gradient-to-r from-yellow-800/20 to-amber-600/20 text-amber-900 border border-amber-800/20" },
]

const frontendStack = [
  { name: "HTML", color: "bg-gradient-to-r from-yellow-800/20 to-amber-600/20 text-amber-900 border border-amber-800/20" },
  { name: "CSS", color: "bg-gradient-to-r from-amber-800/20 to-yellow-700/20 text-amber-900 border border-amber-800/20" },
  { name: "JavaScript", color: "bg-gradient-to-r from-yellow-800/20 to-amber-600/20 text-amber-900 border border-amber-800/20" },
]

const mlStack = [
  { name: "Transformers", color: "bg-gradient-to-r from-amber-800/20 to-yellow-700/20 text-amber-900 border border-amber-800/20" },
  { name: "scikit-learn", color: "bg-gradient-to-r from-yellow-800/20 to-amber-600/20 text-amber-900 border border-amber-800/20" },
  { name: "Torch", color: "bg-gradient-to-r from-amber-800/20 to-yellow-700/20 text-amber-900 border border-amber-800/20" },
  { name: "Pandas", color: "bg-gradient-to-r from-yellow-800/20 to-amber-600/20 text-amber-900 border border-amber-800/20" },
]

export default function SynapsePage() {
  const { t, language } = useLanguage()
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [mousePos, setMousePos] = useState({ x: 0, y: 0 })
  const neuronsRef = useRef<Neuron[]>([])
  const impulsesRef = useRef<Impulse[]>([])
  const [bookState, setBookState] = useState<'closed' | 'open'>('closed')
  const [currentPage, setCurrentPage] = useState(0)
  const [showEasterEgg, setShowEasterEgg] = useState(false)

  const features = [
    {
      icon: <Search className="w-5 h-5" />,
      title: language === "fr" ? "Recherche HAL" : "HAL Search",
      description: "Recherche de thèses scientifiques via l’API HAL avec métadonnées, auteurs, résumés et liens PDF.",
    },
    {
      icon: <FileText className="w-5 h-5" />,
      title: language === "fr" ? "Analyse PDF intelligente" : "Intelligent PDF analysis",
      description: "Extraction du texte, détection de structure, découpage en chunks et préparation du document pour le RAG.",
    },
    {
      icon: <MessageSquare className="w-5 h-5" />,
      title: language === "fr" ? "Chat RAG sourcé" : "Sourced RAG chat",
      description: "Questions-réponses contextuelles avec citations, numéros de pages et passages sources.",
    },
    {
      icon: <Bot className="w-5 h-5" />,
      title: "ML Features",
      description: "Classification automatique, résumés multi-niveaux et recommandations de thèses similaires.",
    },
  ]

  const pipelineSteps = [
    { icon: <MessageSquare className="w-4 h-4" />, label: language === "fr" ? "Requête utilisateur" : "User request" },
    { icon: <Search className="w-4 h-4" />, label: language === "fr" ? "Recherche HAL API" : "HAL API search" },
    { icon: <FileText className="w-4 h-4" />, label: language === "fr" ? "Téléchargement PDF" : "PDF download" },
    { icon: <FileText className="w-4 h-4" />, label: language === "fr" ? "Extraction texte avec PyMuPDF" : "Text extraction with PyMuPDF" },
    { icon: <Cpu className="w-4 h-4" />, label: language === "fr" ? "Chunking et embeddings" : "Chunking and embeddings" },
    { icon: <Database className="w-4 h-4" />, label: language === "fr" ? "Indexation FAISS + BM25" : "FAISS + BM25 indexing" },
    { icon: <Brain className="w-4 h-4" />, label: language === "fr" ? "Retrieval des passages pertinents" : "Relevant passage retrieval" },
    { icon: <Zap className="w-4 h-4" />, label: language === "fr" ? "Réponse LLM avec sources" : "LLM answer with sources" },
  ]

  // Book pages content
  const bookPages = [
    // Page 1 - Introduction
    {
      title: "Synapse",
      subtitle: language === "fr" ? "Assistant IA RAG pour l’exploration de thèses scientifiques" : "RAG AI assistant for exploring scientific theses",
      content: (
        <div className="space-y-4 text-center">
          <div className="relative w-16 h-16 mx-auto rounded-full bg-gradient-to-br from-amber-900 via-yellow-800 to-amber-500 flex items-center justify-center shadow-lg shadow-amber-900/20">
            <Brain className="w-8 h-8 text-white" />
            <button
              type="button"
              aria-label="Synapse insight"
              onClick={() => setShowEasterEgg(true)}
              className="absolute inset-0 rounded-full opacity-0"
            />
          </div>
          <p className="text-amber-900/80 leading-relaxed text-sm">
            {language === "fr" ? "Synapse permet de rechercher des thèses via l’API HAL, d’analyser automatiquement leurs PDF et de poser des questions en langage naturel avec des réponses contextualisées, sourcées et vérifiables." : "Synapse lets users search theses through the HAL API, automatically analyze their PDFs and ask natural-language questions with contextualized, sourced and verifiable answers."}
          </p>
          <div className="flex flex-col items-center justify-center gap-1">
            <span className="px-3 py-1 bg-gradient-to-r from-amber-900/15 to-yellow-700/20 text-amber-900 text-xs rounded-full border border-amber-800/20">
              {language === "fr" ? "182K+ documents académiques indexables via HAL" : "182K+ academic documents indexable through HAL"}
            </span>
            <span className="px-3 py-1 bg-gradient-to-r from-amber-800/15 to-yellow-600/20 text-amber-900 text-xs rounded-full border border-amber-800/20">
              {language === "fr" ? "HAL Science · RAG · Analyse PDF · Réponses sourcées" : "HAL Science · RAG · PDF Analysis · Sourced answers"}
            </span>
          </div>
        </div>
      ),
    },
    // Page 2 - Features
    {
      title: language === "fr" ? "Fonctionnalités" : "Features",
      subtitle: language === "fr" ? "Ce que Synapse peut faire" : "What Synapse can do",
      content: (
        <div className="grid h-full grid-rows-4 gap-[clamp(0.35rem,1vw,0.75rem)]">
          {features.map((feature, index) => (
            <div key={index} className="grid grid-cols-[clamp(1.55rem,3vw,2.2rem)_minmax(0,1fr)] items-center gap-[clamp(0.35rem,0.9vw,0.65rem)] rounded-lg border border-amber-800/15 bg-transparent p-[clamp(0.35rem,0.9vw,0.7rem)]">
              <div className="w-[clamp(1.55rem,3vw,2.2rem)] h-[clamp(1.55rem,3vw,2.2rem)] rounded-full bg-gradient-to-br from-amber-900 via-yellow-800 to-amber-500 flex items-center justify-center text-white flex-shrink-0 shadow-sm shadow-amber-900/20">
                {feature.icon}
              </div>
              <div className="min-w-0">
                <h4 className="font-semibold text-amber-900 text-[clamp(0.74rem,1.25vw,0.95rem)] leading-tight">{feature.title}</h4>
                <p className="break-words text-amber-800/70 text-[clamp(0.58rem,0.9vw,0.72rem)] leading-snug">
                  {language === "fr" ? feature.description : [
                    "Scientific thesis search through the HAL API with metadata, authors, abstracts and PDF links.",
                    "Text extraction, structure detection, chunking and document preparation for RAG.",
                    "Contextual question answering with citations, page numbers and source passages.",
                    "Automatic classification, multi-level summaries and recommendations of similar theses.",
                  ][index]}
                </p>
              </div>
            </div>
          ))}
        </div>
      ),
    },
    // Page 3 - Tech Stack
    {
      title: language === "fr" ? "Technologies" : "Tech Stack",
      subtitle: language === "fr" ? "Outils utilisés" : "Tools used",
      content: (
        <div className="grid h-full grid-cols-1 gap-[clamp(0.35rem,0.9vw,0.7rem)] sm:grid-cols-2 sm:grid-rows-2">
          <div className="min-w-0 rounded-lg border border-amber-800/15 bg-transparent p-[clamp(0.35rem,0.9vw,0.75rem)]">
            <h4 className="font-semibold text-amber-800 text-[clamp(0.64rem,1vw,0.82rem)] mb-[clamp(0.25rem,0.8vw,0.55rem)] flex items-center gap-1">
              <Cpu className="w-3 h-3" />
              Backend
            </h4>
            <div className="flex min-w-0 flex-wrap gap-1">
              {backendStack.map((tech) => (
                <span key={tech.name} className={`max-w-full break-words px-1.5 py-0.5 text-[clamp(0.52rem,0.82vw,0.68rem)] rounded ${tech.color}`}>
                  {tech.name}
                </span>
              ))}
            </div>
          </div>
          <div className="min-w-0 rounded-lg border border-amber-800/15 bg-transparent p-[clamp(0.35rem,0.9vw,0.75rem)]">
            <h4 className="font-semibold text-amber-800 text-[clamp(0.64rem,1vw,0.82rem)] mb-[clamp(0.25rem,0.8vw,0.55rem)] flex items-center gap-1">
              <FileText className="w-3 h-3" />
              {language === "fr" ? "RAG / Recherche" : "RAG / Search"}
            </h4>
            <div className="flex min-w-0 flex-wrap gap-1">
              {ragStack.map((tech) => (
                <span key={tech.name} className={`max-w-full break-words px-1.5 py-0.5 text-[clamp(0.52rem,0.82vw,0.68rem)] rounded ${tech.color}`}>
                  {tech.name}
                </span>
              ))}
            </div>
          </div>
          <div className="min-w-0 rounded-lg border border-amber-800/15 bg-transparent p-[clamp(0.35rem,0.9vw,0.75rem)]">
            <h4 className="font-semibold text-amber-800 text-[clamp(0.64rem,1vw,0.82rem)] mb-[clamp(0.25rem,0.8vw,0.55rem)] flex items-center gap-1">
              <FileText className="w-3 h-3" />
              Frontend
            </h4>
            <div className="flex min-w-0 flex-wrap gap-1">
              {frontendStack.map((tech) => (
                <span key={tech.name} className={`max-w-full break-words px-1.5 py-0.5 text-[clamp(0.52rem,0.82vw,0.68rem)] rounded ${tech.color}`}>
                  {tech.name}
                </span>
              ))}
            </div>
          </div>
          <div className="min-w-0 rounded-lg border border-amber-800/15 bg-transparent p-[clamp(0.35rem,0.9vw,0.75rem)]">
            <h4 className="font-semibold text-amber-800 text-[clamp(0.64rem,1vw,0.82rem)] mb-[clamp(0.25rem,0.8vw,0.55rem)] flex items-center gap-1">
              <Bot className="w-3 h-3" />
              Machine Learning
            </h4>
            <div className="flex min-w-0 flex-wrap gap-1">
              {mlStack.map((tech) => (
                <span key={tech.name} className={`max-w-full break-words px-1.5 py-0.5 text-[clamp(0.52rem,0.82vw,0.68rem)] rounded ${tech.color}`}>
                  {tech.name}
                </span>
              ))}
            </div>
          </div>
        </div>
      ),
    },
    // Page 4 - Pipeline
    {
      title: "Pipeline RAG",
      subtitle: language === "fr" ? "Flux de données" : "Data flow",
      content: (
        <div className="grid h-full grid-cols-1 gap-[clamp(0.35rem,1vw,0.7rem)] sm:grid-cols-2 sm:grid-rows-4">
          {pipelineSteps.map((step, index) => (
            <div key={index} className="relative grid min-w-0 grid-cols-[clamp(1rem,1.8vw,1.35rem)_minmax(0,1fr)] items-center gap-[clamp(0.2rem,0.55vw,0.45rem)] rounded-lg border border-amber-800/15 bg-transparent p-[clamp(0.35rem,0.85vw,0.65rem)] pt-[clamp(0.85rem,1.45vw,1.1rem)]">
              <div className="absolute left-[clamp(0.25rem,0.65vw,0.45rem)] top-[clamp(0.25rem,0.65vw,0.45rem)] flex h-[clamp(0.8rem,1.25vw,1rem)] min-w-[clamp(0.8rem,1.25vw,1rem)] items-center justify-center rounded-full bg-gradient-to-br from-amber-900 via-yellow-800 to-amber-500 px-1 text-[clamp(0.42rem,0.65vw,0.52rem)] font-bold text-white">
                {index + 1}
              </div>
              <div className="w-[clamp(1rem,1.8vw,1.35rem)] h-[clamp(1rem,1.8vw,1.35rem)] rounded bg-amber-200/50 flex items-center justify-center text-amber-700 [&_svg]:h-[0.85em] [&_svg]:w-[0.85em]">
                {step.icon}
              </div>
              <span className="min-w-0 whitespace-normal text-[clamp(0.48rem,0.76vw,0.66rem)] leading-tight text-amber-900 font-medium">{step.label}</span>
            </div>
          ))}
        </div>
      ),
    },
    // Page 5 - Demo video
    {
      title: language === "fr" ? "Démo vidéo" : "Video demo",
      subtitle: language === "fr" ? "Présentation du projet" : "Project presentation",
      content: (
        <div className="space-y-3">
          <div className="flex items-center gap-2 text-amber-900">
            <PlayCircle className="w-5 h-5 text-amber-800" />
            <p className="text-sm font-semibold">
              {language === "fr" ? "Présentation de Synapse" : "Synapse presentation"}
            </p>
          </div>
          <div className="relative aspect-video overflow-hidden rounded-lg border border-amber-300/60 bg-black shadow-inner">
            <video
              src={assetPath("/videos/synapse-demo.mp4")}
              controls
              preload="metadata"
              className="h-full w-full object-contain"
            >
              Your browser does not support the video tag.
            </video>
          </div>
          <p className="text-xs leading-relaxed text-amber-800/75">
            {language === "fr"
              ? "Une présentation complète du fonctionnement, de l'interface et du parcours utilisateur du projet."
              : "A complete walkthrough of the project workflow, interface and user journey."}
          </p>
        </div>
      ),
    },
    // Page 6 - CTA
    {
      title: language === "fr" ? "Découvrir" : "Explore",
      subtitle: language === "fr" ? "Voir le projet" : "View the project",
      content: (
        <div className="space-y-6 text-center pt-4">
          <div className="w-20 h-20 mx-auto rounded-full bg-gradient-to-br from-amber-900 via-yellow-800 to-amber-500 flex items-center justify-center shadow-lg shadow-amber-900/20">
            <Github className="w-10 h-10 text-white" />
          </div>
          <p className="text-amber-800/80 text-sm">
            {language === "fr" 
              ? "Explorez le code source et contribuez au projet" 
              : "Explore the source code and contribute to the project"}
          </p>
          <Button asChild className="bg-gradient-to-r from-amber-900 via-yellow-800 to-amber-500 hover:opacity-90 text-white shadow-lg shadow-amber-900/25 border border-amber-700/40">
            <a href="https://github.com/jeanlisek/Synapse" target="_blank" rel="noopener noreferrer">
              <Github className="w-4 h-4 mr-2" />
              {t("synapse.viewGithub")}
            </a>
          </Button>
        </div>
      ),
    },
  ]

  const closeBook = () => {
    setBookState('closed')
    setCurrentPage(0)
  }

  // Neural network background animation
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return

    const ctx = canvas.getContext("2d")
    if (!ctx) return

    let animationFrameId: number

    const resize = () => {
      canvas.width = window.innerWidth
      canvas.height = window.innerHeight
      initNeurons()
    }

    const initNeurons = () => {
      neuronsRef.current = []
      const neuronCount = Math.min(50, Math.floor((canvas.width * canvas.height) / 20000))

      for (let i = 0; i < neuronCount; i++) {
        const neuron: Neuron = {
          x: Math.random() * canvas.width,
          y: Math.random() * canvas.height,
          radius: Math.random() * 3 + 2,
          pulsePhase: Math.random() * Math.PI * 2,
          connections: [],
        }

        for (let j = 0; j < neuronsRef.current.length; j++) {
          const other = neuronsRef.current[j]
          const dx = neuron.x - other.x
          const dy = neuron.y - other.y
          const distance = Math.sqrt(dx * dx + dy * dy)

          if (distance < 150 && neuron.connections.length < 3) {
            neuron.connections.push(j)
          }
        }

        neuronsRef.current.push(neuron)
      }
    }

    const createImpulse = () => {
      const neurons = neuronsRef.current
      if (neurons.length < 2) return

      const fromIndex = Math.floor(Math.random() * neurons.length)
      const neuron = neurons[fromIndex]

      if (neuron.connections.length > 0) {
        const toIndex = neuron.connections[Math.floor(Math.random() * neuron.connections.length)]
        impulsesRef.current.push({
          fromIndex,
          toIndex,
          progress: 0,
          speed: 0.02 + Math.random() * 0.02,
        })
      }
    }

    const animate = () => {
      ctx.fillStyle = "rgba(10, 10, 10, 0.15)"
      ctx.fillRect(0, 0, canvas.width, canvas.height)

      const neurons = neuronsRef.current
      const time = Date.now() * 0.001

      ctx.strokeStyle = "rgba(139, 92, 246, 0.08)"
      ctx.lineWidth = 1

      neurons.forEach((neuron) => {
        neuron.connections.forEach((connIndex) => {
          const other = neurons[connIndex]
          ctx.beginPath()
          ctx.moveTo(neuron.x, neuron.y)
          ctx.lineTo(other.x, other.y)
          ctx.stroke()
        })
      })

      impulsesRef.current = impulsesRef.current.filter((impulse) => {
        impulse.progress += impulse.speed

        if (impulse.progress >= 1) return false

        const from = neurons[impulse.fromIndex]
        const to = neurons[impulse.toIndex]

        const x = from.x + (to.x - from.x) * impulse.progress
        const y = from.y + (to.y - from.y) * impulse.progress

        ctx.beginPath()
        ctx.arc(x, y, 3, 0, Math.PI * 2)
        const gradient = ctx.createRadialGradient(x, y, 0, x, y, 3)
        gradient.addColorStop(0, "rgba(6, 182, 212, 1)")
        gradient.addColorStop(1, "rgba(139, 92, 246, 0)")
        ctx.fillStyle = gradient
        ctx.fill()

        return true
      })

      if (Math.random() < 0.08) {
        createImpulse()
      }

      neurons.forEach((neuron) => {
        const pulse = Math.sin(time * 2 + neuron.pulsePhase) * 0.3 + 0.7
        
        const dx = mousePos.x - neuron.x
        const dy = mousePos.y - neuron.y
        const distance = Math.sqrt(dx * dx + dy * dy)
        const isHovered = distance < 80

        ctx.beginPath()
        ctx.arc(neuron.x, neuron.y, neuron.radius * (isHovered ? 1.3 : 1), 0, Math.PI * 2)

        if (isHovered) {
          const gradient = ctx.createRadialGradient(
            neuron.x, neuron.y, 0,
            neuron.x, neuron.y, neuron.radius * 2
          )
          gradient.addColorStop(0, `rgba(6, 182, 212, ${pulse})`)
          gradient.addColorStop(1, "rgba(139, 92, 246, 0)")
          ctx.fillStyle = gradient
          ctx.shadowColor = "#06B6D4"
          ctx.shadowBlur = 10
        } else {
          ctx.fillStyle = `rgba(139, 92, 246, ${pulse * 0.4})`
          ctx.shadowBlur = 0
        }

        ctx.fill()
        ctx.shadowBlur = 0
      })

      animationFrameId = requestAnimationFrame(animate)
    }

    const handleMouseMove = (e: MouseEvent) => {
      setMousePos({ x: e.clientX, y: e.clientY })
    }

    resize()
    window.addEventListener("resize", resize)
    window.addEventListener("mousemove", handleMouseMove)
    animate()

    return () => {
      window.removeEventListener("resize", resize)
      window.removeEventListener("mousemove", handleMouseMove)
      cancelAnimationFrame(animationFrameId)
    }
  }, [mousePos])

  return (
    <div className="min-h-screen bg-background relative">
      {/* Neural Network Background */}
      <canvas
        ref={canvasRef}
        className="fixed inset-0 pointer-events-none z-0"
      />

      {/* Overlay */}
      <div className="fixed inset-0 bg-background/80 pointer-events-none z-0" />

      <Header />
      
      {/* Hero Section */}
      <section className="relative z-10 pt-24 pb-8 px-4">
        <div className="max-w-6xl mx-auto">
          <Link 
            href="/" 
            className="inline-flex items-center gap-2 text-muted-foreground hover:text-foreground transition-colors mb-4"
          >
            <ArrowLeft className="w-4 h-4" />
            {t("nav.home")}
          </Link>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="flex items-center gap-4 mb-4"
          >
            <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-synapse-violet to-synapse-cyan flex items-center justify-center">
              <Brain className="w-6 h-6 text-white" />
            </div>
            <Badge className="bg-synapse-violet/20 text-[#8B5CF6] border-synapse-violet/30">
              {t("synapse.badge")}
            </Badge>
          </motion.div>

          <motion.h1 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="text-4xl sm:text-5xl font-bold mb-2 text-foreground"
          >
            {t("synapse.title")}
          </motion.h1>
          <motion.p 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.15 }}
            className="text-xl text-synapse-cyan mb-4"
          >
            {t("synapse.subtitle")}
          </motion.p>
          <motion.p 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className="text-muted-foreground max-w-2xl"
          >
            {t("synapse.description")}
          </motion.p>
        </div>
      </section>

      {/* 3D library: the book waits on the desk */}
      <section className="relative z-10 px-4 pb-12">
        <div className="relative mx-auto h-[78vh] min-h-[540px] max-w-6xl overflow-hidden rounded-3xl border border-amber-700/30 shadow-2xl shadow-amber-950/40">
          <LibraryScene
            opened={bookState === "open"}
            onOpenBook={() => setBookState("open")}
            hintLabel={language === "fr" ? "Ouvrir le livre" : "Open the book"}
          />

          {bookState !== "open" && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 1.2 }}
              className="pointer-events-none absolute inset-x-0 bottom-5 flex justify-center"
            >
              <span className="rounded-full border border-amber-300/40 bg-amber-950/75 px-5 py-2 text-sm font-medium text-amber-100 backdrop-blur">
                {language === "fr" ? "Clique sur le livre · glisse pour regarder autour" : "Click the book · drag to look around"}
              </span>
            </motion.div>
          )}

          <AnimatePresence>
            {bookState === "open" && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ delay: 0.6, duration: 0.5 }}
                className="absolute inset-0 flex items-center justify-center overflow-y-auto bg-[radial-gradient(ellipse_at_center,rgba(30,15,5,0.35),rgba(20,10,3,0.75))] p-3"
              >
                {/* Desktop: the book opens on the desk */}
                <div className="hidden w-full md:block">
                  <SynapseBook
                    chapters={bookPages}
                    language={language}
                    openLabel={t("synapse.openBook")}
                    closeLabel={t("synapse.closeBook")}
                    autoOpen
                    onClose={closeBook}
                  />
                </div>

                {/* Mobile: readable card version */}
                <div className="flex w-full flex-col items-center py-4 md:hidden">
                  <div className="w-full max-w-xl rounded-2xl border border-amber-800/20 bg-[#f5e0b8] p-5 shadow-2xl shadow-amber-950/25">
                    <div className="rounded-xl border border-amber-800/20 bg-[radial-gradient(circle_at_50%_0%,rgba(255,248,220,0.9),rgba(245,224,184,0.96))] p-4">
                      <h3 className="mb-1 text-2xl font-bold leading-tight text-amber-900">{bookPages[currentPage].title}</h3>
                      <p className="mb-4 text-sm leading-tight text-amber-700/75">{bookPages[currentPage].subtitle}</p>
                      <div className="min-h-[320px] text-amber-900">{bookPages[currentPage].content}</div>
                    </div>
                  </div>
                  <div className="mt-5 flex items-center gap-4">
                    <Button
                      variant="outline"
                      size="icon"
                      onClick={() => setCurrentPage((page) => Math.max(0, page - 1))}
                      disabled={currentPage === 0}
                      className="rounded-full border border-amber-700/40 bg-gradient-to-r from-amber-900 via-yellow-800 to-amber-500 text-white disabled:opacity-40"
                    >
                      <ChevronLeft className="w-5 h-5" />
                    </Button>
                    <span className="text-sm text-amber-100/90">
                      {currentPage + 1} / {bookPages.length}
                    </span>
                    <Button
                      variant="outline"
                      size="icon"
                      onClick={() => setCurrentPage((page) => Math.min(bookPages.length - 1, page + 1))}
                      disabled={currentPage === bookPages.length - 1}
                      className="rounded-full border border-amber-700/40 bg-gradient-to-r from-amber-900 via-yellow-800 to-amber-500 text-white disabled:opacity-40"
                    >
                      <ChevronRight className="w-5 h-5" />
                    </Button>
                  </div>
                  <Button
                    variant="ghost"
                    onClick={closeBook}
                    className="mt-4 border border-amber-700/40 bg-gradient-to-r from-amber-900 via-yellow-800 to-amber-500 text-white"
                  >
                    {t("synapse.closeBook")}
                  </Button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </section>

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
              className="relative max-w-md overflow-visible rounded-2xl border border-amber-700/40 bg-[#f5e0b8] p-5 pr-28 text-amber-950 shadow-2xl shadow-black/40"
              onClick={(event) => event.stopPropagation()}
            >
                <img
                  src={assetPath("/images/easter-eggs/personnage-easteregg.webp")}
                  alt=""
                  aria-hidden="true"
                  className="pointer-events-none absolute bottom-full right-3 z-10 w-36 translate-y-[15px]"

                />
              <h3 className="mb-2 text-lg font-bold">Easter egg - Synapse</h3>
              <div className="space-y-2 text-sm leading-relaxed text-amber-950">
                <p><strong>{language === "fr" ? "Stack/imports :" : "Stack/imports:"}</strong> {language === "fr" ? "la page combine Canvas API, Framer Motion, lucide-react, `Button`, `Badge` et les hooks `useRef`, `useEffect`, `useState`." : "the page combines Canvas API, Framer Motion, lucide-react, `Button`, `Badge` and the `useRef`, `useEffect`, `useState` hooks."}</p>
                <p><strong>{language === "fr" ? "États clés :" : "Key states:"}</strong> {language === "fr" ? "chaque feuille du livre a un recto et un verso et pivote sur la reliure via une `MotionValue` d'angle (Framer Motion); `neuronsRef` et `impulsesRef` animent le fond." : "each book sheet has a front and back and hinges on the spine through an angle `MotionValue` (Framer Motion); `neuronsRef` and `impulsesRef` animate the background."}</p>
                <p><strong>{language === "fr" ? "Interaction :" : "Interaction:"}</strong> {language === "fr" ? "`openBook()` enchaîne `rotating {'->'} opening {'->'} open`, puis le contenu est rendu depuis le tableau `bookPages`." : "`openBook()` chains `rotating {'->'} opening {'->'} open`, then content is rendered from the `bookPages` array."}</p>
                <p><strong>{language === "fr" ? "Astuce :" : "Main trick:"}</strong> {language === "fr" ? "la profondeur des feuilles passe par `translateZ` (en 3D, `z-index` ne suffit plus), et un léger `skewY` lié au sinus de l'angle simule la courbure du papier. Sur mobile, le contenu bascule en carte lisible." : "sheet stacking uses `translateZ` (in 3D, `z-index` is not enough), and a slight `skewY` driven by the sine of the angle fakes the paper curl. On mobile, the content switches to a readable card."}</p>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="relative z-10">
        <Footer />
      </div>
    </div>
  )
}
