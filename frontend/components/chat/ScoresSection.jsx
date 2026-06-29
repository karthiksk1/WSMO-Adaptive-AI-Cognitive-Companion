import { useState } from 'react'
import { ChevronDown, ChevronUp } from 'lucide-react'

function ScoreBar({ label, value }) {
  const pct = (value / 10) * 100
  const color = pct >= 70 ? 'bg-emerald-500' : pct >= 50 ? 'bg-amber-500' : 'bg-red-500'
  return (
    <div className="flex items-center gap-2">
      <span className="text-xs text-gray-500 dark:text-gray-400 w-24 flex-shrink-0">{label}</span>
      <div className="flex-1 h-1.5 bg-gray-200 dark:bg-gray-700 rounded-full overflow-hidden">
        <div className={`h-full rounded-full ${color}`} style={{ width: `${pct}%` }} />
      </div>
      <span className="text-xs text-gray-500 dark:text-gray-400 w-8 text-right">{value}/10</span>
    </div>
  )
}

export default function ScoresSection({ scores }) {
  const [open, setOpen] = useState(false)
  return (
    <div className="mt-3 border-t border-gray-100 dark:border-gray-800 pt-2">
      <button onClick={() => setOpen(p => !p)}
        className="flex items-center gap-1 text-xs text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 transition">
        {open ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
        {open ? 'Hide scores' : 'View scores'}
      </button>
      {open && (
        <div className="mt-2 space-y-1.5">
          <ScoreBar label="Relevance" value={scores.relevance} />
          <ScoreBar label="Coherence" value={scores.coherence} />
          <ScoreBar label="Groundedness" value={scores.groundedness} />
        </div>
      )}
    </div>
  )
}
