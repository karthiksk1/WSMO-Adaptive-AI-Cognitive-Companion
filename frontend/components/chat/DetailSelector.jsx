'use client'
import { useState, useRef, useEffect } from 'react'
import { ChevronDown } from 'lucide-react'

const LEVELS = [
  { value: 'brief',    label: 'Brief',    desc: '1-3 sentences',        emoji: '⚡' },
  { value: 'normal',   label: 'Normal',   desc: 'Balanced response',    emoji: '💬' },
  { value: 'detailed', label: 'Detailed', desc: 'Thorough with examples', emoji: '📖' },
  { value: 'expert',   label: 'Expert',   desc: 'Full technical depth', emoji: '🔬' },
]

export default function DetailSelector({ value, onChange }) {
  const [open, setOpen] = useState(false)
  const ref = useRef(null)
  const current = LEVELS.find(l => l.value === value) || LEVELS[1]

  // Close on outside click
  useEffect(() => {
    const handler = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false)
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [])

  return (
    <div ref={ref} className="relative flex-shrink-0">
      <button
        type="button"
        onClick={() => setOpen(p => !p)}
        className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-gray-200 dark:border-gray-600 bg-white dark:bg-gray-700 hover:border-indigo-400 dark:hover:border-indigo-500 transition text-xs font-medium text-gray-600 dark:text-gray-300 select-none">
        <span>{current.emoji}</span>
        <span>{current.label}</span>
        <ChevronDown className={`w-3 h-3 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <div className="absolute bottom-full mb-2 left-0 w-52 bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-xl shadow-xl z-[100] py-1">
          <p className="text-xs text-gray-400 dark:text-gray-500 px-3 py-1.5 font-medium uppercase tracking-wide">
            Response detail
          </p>
          {LEVELS.map(l => (
            <button
              key={l.value}
              type="button"
              onClick={() => { onChange(l.value); setOpen(false) }}
              className={`w-full flex items-center gap-3 px-3 py-2.5 text-left transition
                ${value === l.value
                  ? 'bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400'
                  : 'hover:bg-gray-50 dark:hover:bg-gray-800 text-gray-700 dark:text-gray-300'
                }`}>
              <span className="text-lg leading-none">{l.emoji}</span>
              <div>
                <p className="text-sm font-medium">{l.label}</p>
                <p className="text-xs text-gray-400 dark:text-gray-500">{l.desc}</p>
              </div>
              {value === l.value && (
                <span className="ml-auto text-indigo-500 text-xs">✓</span>
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
