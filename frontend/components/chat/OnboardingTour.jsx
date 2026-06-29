'use client'
import { useState, useEffect } from 'react'
import { X, ChevronRight, ChevronLeft } from 'lucide-react'

const STEPS = [
  {
    title: 'Welcome to WSMO AI 👋',
    desc: 'Your personal AI assistant with memory, learning modes, and document understanding. Let\'s take a quick tour.',
    emoji: '✳️',
  },
  {
    title: 'Start a conversation',
    desc: 'Type any question in the input box. Press Enter to send, Shift+Enter for a new line. Use Ctrl+K to start a new chat anytime.',
    emoji: '💬',
  },
  {
    title: 'Upload documents',
    desc: 'Click the 📎 paperclip to upload PDFs or text files. WSMO AI will read them and answer questions from the content.',
    emoji: '📄',
  },
  {
    title: 'Learning mode',
    desc: 'Click the 📖 book icon in the navbar to set your level (Basic/Intermediate/Advanced) and topic domain. WSMO adapts its explanations to your skill level.',
    emoji: '📖',
  },
  {
    title: 'Persona & detail level',
    desc: 'Use the persona selector (✨ Auto) to change how WSMO responds. Use the ⚡/💬/📖/🔬 selector in the input bar to control response length.',
    emoji: '🎯',
  },
  {
    title: 'Voice input & output',
    desc: 'Click the 🎤 mic button to speak your question. Click 🔊 on any response to hear it read aloud. Supports all 21 languages.',
    emoji: '🎤',
  },
  {
    title: 'You\'re all set!',
    desc: 'Explore Settings (bottom of sidebar) to configure language, storage mode, and custom instructions. Enjoy!',
    emoji: '🚀',
  },
]

export default function OnboardingTour({ onComplete }) {
  const [step, setStep] = useState(0)
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    const done = localStorage.getItem('kiro_onboarding_done')
    if (!done) setVisible(true)
  }, [])

  const finish = () => {
    localStorage.setItem('kiro_onboarding_done', 'true')
    setVisible(false)
    onComplete?.()
  }

  if (!visible) return null

  const current = STEPS[step]
  const isLast = step === STEPS.length - 1

  return (
    <div className="fixed inset-0 bg-black/50 z-[9999] flex items-center justify-center p-4">
      <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-2xl w-full max-w-sm border border-gray-200 dark:border-gray-700 p-6">
        <div className="flex items-start justify-between mb-4">
          <span className="text-3xl">{current.emoji}</span>
          <button onClick={finish} className="p-1 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg transition">
            <X className="w-4 h-4 text-gray-400" />
          </button>
        </div>

        <h3 className="font-semibold text-gray-900 dark:text-white text-base mb-2">{current.title}</h3>
        <p className="text-sm text-gray-500 dark:text-gray-400 leading-relaxed mb-6">{current.desc}</p>

        {/* Progress dots */}
        <div className="flex items-center justify-center gap-1.5 mb-5">
          {STEPS.map((_, i) => (
            <div key={i} className={`rounded-full transition-all ${i === step ? 'w-4 h-1.5 bg-indigo-600' : 'w-1.5 h-1.5 bg-gray-300 dark:bg-gray-600'}`} />
          ))}
        </div>

        <div className="flex gap-2">
          {step > 0 && (
            <button onClick={() => setStep(s => s - 1)}
              className="flex items-center gap-1 px-3 py-2 text-sm text-gray-500 hover:text-gray-700 dark:hover:text-gray-300 transition">
              <ChevronLeft className="w-4 h-4" /> Back
            </button>
          )}
          <button onClick={isLast ? finish : () => setStep(s => s + 1)}
            className="flex-1 flex items-center justify-center gap-1 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium rounded-lg transition">
            {isLast ? 'Get started' : 'Next'}
            {!isLast && <ChevronRight className="w-4 h-4" />}
          </button>
        </div>

        <button onClick={finish} className="w-full text-center text-xs text-gray-400 hover:text-gray-500 mt-3 transition">
          Skip tour
        </button>
      </div>
    </div>
  )
}
