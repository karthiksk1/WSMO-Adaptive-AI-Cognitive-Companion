import { useEffect, useState } from 'react'
import { getSessions } from '../../lib/sessions'

const QUICK_ACTIONS = [
  { label: 'Code',    emoji: '</>',  color: 'bg-blue-100 dark:bg-blue-950 text-blue-600 dark:text-blue-400 border-blue-200 dark:border-blue-800' },
  { label: 'Learn',   emoji: '📖',   color: 'bg-green-100 dark:bg-green-950 text-green-600 dark:text-green-400 border-green-200 dark:border-green-800' },
  { label: 'Create',  emoji: '✨',   color: 'bg-purple-100 dark:bg-purple-950 text-purple-600 dark:text-purple-400 border-purple-200 dark:border-purple-800' },
  { label: 'Write',   emoji: '✍️',   color: 'bg-orange-100 dark:bg-orange-950 text-orange-600 dark:text-orange-400 border-orange-200 dark:border-orange-800' },
  { label: 'Analyze', emoji: '📊',   color: 'bg-indigo-100 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-400 border-indigo-200 dark:border-indigo-800' },
]

function getGreeting() {
  const h = new Date().getHours()
  if (h < 12) return 'Good morning'
  if (h < 17) return 'Good afternoon'
  return 'Good evening'
}

function getShortName(email) {
  if (!email) return ''
  // Get part before @ 
  const local = email.split('@')[0]
  // Remove numbers from end (karthiksk746 → karthiksk)
  const noNumbers = local.replace(/\d+$/, '')
  // Capitalize first letter
  return noNumbers.charAt(0).toUpperCase() + noNumbers.slice(1)
}

export default function EmptyState({ onSuggestionClick, onModeSelect, userName }) {
  const greeting = `${getGreeting()}, ${getShortName(userName)}`

  return (
    <div className="flex flex-col items-center justify-center min-h-[65vh] px-4 select-none">
      <h1 className="text-3xl font-semibold text-gray-800 dark:text-gray-100 tracking-tight mb-8" style={{fontFamily: 'Georgia, serif'}}>
        {greeting}
      </h1>

      <div className="flex flex-wrap justify-center gap-2">
        {QUICK_ACTIONS.map((a, i) => (
          <button
            key={i}
            onClick={() => onModeSelect?.(a)}
            className="flex items-center gap-1.5 px-4 py-2 rounded-full border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 text-sm text-gray-600 dark:text-gray-400 hover:border-indigo-400 dark:hover:border-indigo-600 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/20 transition shadow-sm">
            <span className="text-base leading-none">{a.emoji}</span>
            {a.label}
          </button>
        ))}
      </div>
    </div>
  )
}
