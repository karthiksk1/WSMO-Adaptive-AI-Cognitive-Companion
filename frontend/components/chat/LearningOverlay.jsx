import { HelpCircle } from 'lucide-react'

export default function LearningOverlay({ overlay, onTopicClick }) {
  if (!overlay) return null
  return (
    <div className="mt-2 bg-indigo-50 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-800 rounded-xl p-4 space-y-3">
      {/* Key Concepts */}
      {overlay.key_concepts?.length > 0 && (
        <div>
          <p className="text-xs font-semibold text-indigo-700 dark:text-indigo-400 mb-1.5">Key Concepts</p>
          <div className="flex flex-wrap gap-1.5">
            {overlay.key_concepts.map((c, i) => (
              <span key={i} className="text-xs bg-indigo-100 dark:bg-indigo-900 text-indigo-700 dark:text-indigo-300 px-2.5 py-1 rounded-full">
                {c}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Related Topics */}
      {overlay.related_topics?.length > 0 && (
        <div>
          <p className="text-xs font-semibold text-indigo-700 dark:text-indigo-400 mb-1.5">Related Topics</p>
          <div className="flex flex-wrap gap-1.5">
            {overlay.related_topics.map((t, i) => (
              <button key={i} onClick={() => onTopicClick?.(t)}
                className="text-xs bg-white dark:bg-gray-900 border border-indigo-200 dark:border-indigo-700 text-indigo-600 dark:text-indigo-400 px-2.5 py-1 rounded-full hover:bg-indigo-100 dark:hover:bg-indigo-900 transition">
                {t}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Self Check */}
      {overlay.self_assessment_prompt && (
        <div className="flex items-start gap-2 bg-white dark:bg-gray-900 rounded-lg p-3 border border-indigo-100 dark:border-indigo-800">
          <HelpCircle className="w-4 h-4 text-indigo-500 flex-shrink-0 mt-0.5" />
          <p className="text-xs text-gray-700 dark:text-gray-300 italic">{overlay.self_assessment_prompt}</p>
        </div>
      )}
    </div>
  )
}
