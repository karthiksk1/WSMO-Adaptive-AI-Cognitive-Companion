'use client'
import { useState, useEffect } from 'react'
import { Sparkles } from 'lucide-react'

// Generate follow-up suggestions based on the response content
function generateSuggestions(content) {
  const lower = content.toLowerCase()
  const suggestions = []

  if (lower.includes('code') || lower.includes('function') || lower.includes('class')) {
    suggestions.push('Can you show me an example?', 'How do I test this?', 'What are common mistakes?')
  } else if (lower.includes('explain') || lower.includes('concept') || lower.includes('means')) {
    suggestions.push('Can you simplify this further?', 'Give me a real-world example', 'What are the alternatives?')
  } else if (lower.includes('step') || lower.includes('how to') || lower.includes('process')) {
    suggestions.push('What could go wrong?', 'Is there a faster way?', 'What tools do I need?')
  } else {
    suggestions.push('Tell me more', 'Can you give an example?', 'What should I do next?')
  }

  return suggestions.slice(0, 3)
}

export default function FollowUpSuggestions({ content, onSelect }) {
  const [suggestions] = useState(() => generateSuggestions(content))

  return (
    <div className="flex flex-wrap gap-1.5 mt-2">
      {suggestions.map((s, i) => (
        <button key={i} onClick={() => onSelect(s)}
          className="flex items-center gap-1 px-3 py-1.5 rounded-full border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 text-xs text-gray-500 dark:text-gray-400 hover:border-indigo-400 hover:text-indigo-600 dark:hover:text-indigo-400 transition">
          <Sparkles className="w-3 h-3" />
          {s}
        </button>
      ))}
    </div>
  )
}
