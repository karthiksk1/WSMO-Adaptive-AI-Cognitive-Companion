'use client'
import { useState, useRef, useEffect } from 'react'
import { BookOpen, ChevronDown, X } from 'lucide-react'

const LEVELS = [
  { value: null, label: 'Off', emoji: '○' },
  { value: 'basic', label: 'Basic', emoji: '🌱', desc: 'Simple explanations, no jargon' },
  { value: 'intermediate', label: 'Intermediate', emoji: '📘', desc: 'Some technical terms, examples' },
  { value: 'advanced', label: 'Advanced', emoji: '🚀', desc: 'Deep dives, edge cases' },
]

const DOMAINS = [
  { value: null, label: 'General', emoji: '💬' },
  { value: 'web', label: 'Web Dev', emoji: '🌐' },
  { value: 'app', label: 'App Dev', emoji: '📱' },
  { value: 'ai', label: 'AI / ML', emoji: '🤖' },
  { value: 'data', label: 'Data Science', emoji: '📊' },
  { value: 'project', label: 'Project', emoji: '📋' },
  { value: 'design', label: 'UI/UX Design', emoji: '🎨' },
  { value: 'devops', label: 'DevOps', emoji: '⚙️' },
  { value: 'security', label: 'Security', emoji: '🔐' },
  { value: 'math', label: 'Math / Science', emoji: '🔢' },
]

export default function LearningPanel({ learningConfig, onChange }) {
  const [open, setOpen] = useState(false)
  const ref = useRef(null)

  const isActive = learningConfig.level !== null
  const currentLevel = LEVELS.find(l => l.value === learningConfig.level) || LEVELS[0]
  const currentDomain = DOMAINS.find(d => d.value === learningConfig.domain) || DOMAINS[0]

  useEffect(() => {
    const handler = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false)
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [])

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen(p => !p)}
        title="Learning mode"
        className={`flex items-center gap-1 p-2 rounded-lg transition
          ${isActive
            ? 'bg-indigo-100 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-400'
            : 'hover:bg-gray-100 dark:hover:bg-gray-800 text-gray-500 dark:text-gray-400'}`}>
        <BookOpen className="w-4 h-4" />
        {isActive && (
          <span className="text-xs font-medium hidden sm:block">{currentLevel.emoji} {currentLevel.label}</span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 top-full mt-1 w-64 bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-xl shadow-xl z-[100] p-3 space-y-3">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold text-gray-700 dark:text-gray-300 uppercase tracking-wide">Learning Mode</p>
            <button onClick={() => setOpen(false)} className="p-0.5 hover:bg-gray-100 dark:hover:bg-gray-800 rounded">
              <X className="w-3.5 h-3.5 text-gray-400" />
            </button>
          </div>

          {/* Level selector */}
          <div>
            <p className="text-xs text-gray-400 dark:text-gray-500 mb-1.5">Your level</p>
            <div className="grid grid-cols-2 gap-1">
              {LEVELS.map(l => (
                <button key={String(l.value)}
                  onClick={() => onChange({ ...learningConfig, level: l.value })}
                  className={`flex items-center gap-1.5 px-2.5 py-2 rounded-lg text-xs font-medium transition text-left
                    ${learningConfig.level === l.value
                      ? 'bg-indigo-100 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-400 border border-indigo-300 dark:border-indigo-700'
                      : 'bg-gray-50 dark:bg-gray-800 text-gray-600 dark:text-gray-400 border border-transparent hover:border-gray-300 dark:hover:border-gray-600'}`}>
                  <span>{l.emoji}</span>
                  <span>{l.label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Domain selector */}
          {learningConfig.level && (
            <div>
              <p className="text-xs text-gray-400 dark:text-gray-500 mb-1.5">Topic / Domain</p>
              <div className="grid grid-cols-2 gap-1 max-h-48 overflow-y-auto">
                {DOMAINS.map(d => (
                  <button key={String(d.value)}
                    onClick={() => onChange({ ...learningConfig, domain: d.value })}
                    className={`flex items-center gap-1.5 px-2.5 py-2 rounded-lg text-xs font-medium transition text-left
                      ${learningConfig.domain === d.value
                        ? 'bg-indigo-100 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-400 border border-indigo-300 dark:border-indigo-700'
                        : 'bg-gray-50 dark:bg-gray-800 text-gray-600 dark:text-gray-400 border border-transparent hover:border-gray-300 dark:hover:border-gray-600'}`}>
                    <span>{d.emoji}</span>
                    <span className="truncate">{d.label}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Active summary */}
          {learningConfig.level && (
            <div className="bg-indigo-50 dark:bg-indigo-950/30 rounded-lg px-3 py-2 text-xs text-indigo-600 dark:text-indigo-400">
              {currentLevel.emoji} {currentLevel.label} · {currentDomain.emoji} {currentDomain.label}
              <p className="text-indigo-400 dark:text-indigo-500 mt-0.5">{currentLevel.desc}</p>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
