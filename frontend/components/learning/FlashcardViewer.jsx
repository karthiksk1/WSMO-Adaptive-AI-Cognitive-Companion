'use client'
import { useState } from 'react'
import { ChevronLeft, ChevronRight, RotateCcw, Eye } from 'lucide-react'

export default function FlashcardViewer({ cards, onClose }) {
  const [index, setIndex] = useState(0)
  const [flipped, setFlipped] = useState(false)
  const [known, setKnown] = useState(new Set())

  if (!cards?.length) return null
  const card = cards[index]
  const progress = Math.round(((index + 1) / cards.length) * 100)

  const next = () => { setIndex(i => Math.min(i + 1, cards.length - 1)); setFlipped(false) }
  const prev = () => { setIndex(i => Math.max(i - 1, 0)); setFlipped(false) }

  return (
    <div className="fixed inset-0 bg-black/50 z-[9999] flex items-center justify-center p-4">
      <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-2xl w-full max-w-lg border border-gray-200 dark:border-gray-700">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100 dark:border-gray-800">
          <h2 className="font-semibold text-gray-900 dark:text-white">Flashcards</h2>
          <div className="flex items-center gap-3">
            <span className="text-xs text-gray-400">{index + 1} / {cards.length}</span>
            <span className="text-xs text-green-600 dark:text-green-400">{known.size} known</span>
            <button onClick={onClose} className="text-gray-400 hover:text-gray-600 text-lg">×</button>
          </div>
        </div>

        {/* Progress bar */}
        <div className="h-1 bg-gray-100 dark:bg-gray-800">
          <div className="h-full bg-indigo-500 transition-all" style={{ width: `${progress}%` }} />
        </div>

        {/* Card */}
        <div className="p-6">
          <div
            onClick={() => setFlipped(f => !f)}
            className={`min-h-[180px] rounded-xl border-2 cursor-pointer flex flex-col items-center justify-center p-6 text-center transition-all
              ${flipped
                ? 'bg-indigo-50 dark:bg-indigo-950/30 border-indigo-300 dark:border-indigo-700'
                : 'bg-gray-50 dark:bg-gray-800 border-gray-200 dark:border-gray-700'}`}>
            <p className="text-xs font-medium uppercase tracking-wide text-gray-400 mb-3">
              {flipped ? '💡 Answer' : '❓ Question'}
            </p>
            <p className="text-base text-gray-800 dark:text-gray-200 leading-relaxed">
              {flipped ? card.answer : card.question}
            </p>
            {!flipped && (
              <p className="text-xs text-gray-400 mt-4 flex items-center gap-1">
                <Eye className="w-3 h-3" /> Click to reveal answer
              </p>
            )}
          </div>
        </div>

        {/* Controls */}
        <div className="flex items-center justify-between px-5 pb-5 gap-3">
          <button onClick={prev} disabled={index === 0}
            className="p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 disabled:opacity-30 transition">
            <ChevronLeft className="w-5 h-5 text-gray-600 dark:text-gray-400" />
          </button>

          {flipped && (
            <div className="flex gap-2 flex-1 justify-center">
              <button onClick={() => { setKnown(s => { const n = new Set(s); n.delete(index); return n }); next() }}
                className="flex-1 py-2 rounded-lg bg-red-100 dark:bg-red-950/30 text-red-600 dark:text-red-400 text-sm font-medium hover:bg-red-200 transition">
                ✗ Still learning
              </button>
              <button onClick={() => { setKnown(s => new Set([...s, index])); next() }}
                className="flex-1 py-2 rounded-lg bg-green-100 dark:bg-green-950/30 text-green-600 dark:text-green-400 text-sm font-medium hover:bg-green-200 transition">
                ✓ Got it!
              </button>
            </div>
          )}

          <button onClick={next} disabled={index === cards.length - 1}
            className="p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 disabled:opacity-30 transition">
            <ChevronRight className="w-5 h-5 text-gray-600 dark:text-gray-400" />
          </button>
        </div>
      </div>
    </div>
  )
}
