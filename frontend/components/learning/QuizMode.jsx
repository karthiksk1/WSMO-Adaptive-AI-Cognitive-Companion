'use client'
import { useState } from 'react'
import { CheckCircle, XCircle, Trophy } from 'lucide-react'

export default function QuizMode({ questions, topic, onClose, onResult }) {
  const [current, setCurrent] = useState(0)
  const [selected, setSelected] = useState(null)
  const [answers, setAnswers] = useState([])
  const [showResult, setShowResult] = useState(false)
  const [result, setResult] = useState(null)

  if (!questions?.length) return null
  const q = questions[current]
  const isLast = current === questions.length - 1

  const handleSelect = (opt) => {
    if (selected) return
    setSelected(opt)
  }

  const handleNext = async () => {
    const newAnswers = [...answers, { question: q.question, selected, correct: q.correct, explanation: q.explanation }]
    setAnswers(newAnswers)

    if (isLast) {
      const score = newAnswers.filter(a => a.selected === a.correct).length
      const wrong = newAnswers.filter(a => a.selected !== a.correct)
      const res = { score, total: questions.length, wrong }
      setResult(res)
      setShowResult(true)
      onResult?.(res)
    } else {
      setCurrent(c => c + 1)
      setSelected(null)
    }
  }

  if (showResult) {
    const pct = Math.round((result.score / result.total) * 100)
    return (
      <div className="fixed inset-0 bg-black/50 z-[9999] flex items-center justify-center p-4">
        <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-2xl w-full max-w-md border border-gray-200 dark:border-gray-700 p-6 text-center">
          <Trophy className={`w-12 h-12 mx-auto mb-3 ${pct >= 60 ? 'text-yellow-500' : 'text-gray-400'}`} />
          <h2 className="text-xl font-bold text-gray-900 dark:text-white mb-1">Quiz Complete!</h2>
          <p className="text-3xl font-bold text-indigo-600 dark:text-indigo-400 my-3">{result.score}/{result.total}</p>
          <p className="text-sm text-gray-500 mb-4">{pct}% — {pct >= 80 ? '🎉 Excellent!' : pct >= 60 ? '👍 Good job!' : '📚 Keep studying!'}</p>

          {result.wrong.length > 0 && (
            <div className="text-left bg-red-50 dark:bg-red-950/30 rounded-xl p-4 mb-4">
              <p className="text-xs font-semibold text-red-600 dark:text-red-400 mb-2">Review these:</p>
              {result.wrong.map((w, i) => (
                <div key={i} className="mb-2">
                  <p className="text-xs text-gray-700 dark:text-gray-300 font-medium">{w.question}</p>
                  <p className="text-xs text-green-600 dark:text-green-400">✓ {w.correct}: {questions.find(q => q.question === w.question)?.options?.[w.correct]}</p>
                  {w.explanation && <p className="text-xs text-gray-500 mt-0.5">{w.explanation}</p>}
                </div>
              ))}
            </div>
          )}

          <button onClick={onClose}
            className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-sm font-medium transition">
            Done
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="fixed inset-0 bg-black/50 z-[9999] flex items-center justify-center p-4">
      <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-2xl w-full max-w-lg border border-gray-200 dark:border-gray-700">
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100 dark:border-gray-800">
          <h2 className="font-semibold text-gray-900 dark:text-white">Quiz: {topic}</h2>
          <span className="text-xs text-gray-400">{current + 1} / {questions.length}</span>
        </div>

        <div className="h-1 bg-gray-100 dark:bg-gray-800">
          <div className="h-full bg-indigo-500 transition-all" style={{ width: `${((current + 1) / questions.length) * 100}%` }} />
        </div>

        <div className="p-6">
          <p className="text-base font-medium text-gray-900 dark:text-white mb-5">{q.question}</p>
          <div className="space-y-2">
            {Object.entries(q.options || {}).map(([key, val]) => {
              const isCorrect = key === q.correct
              const isSelected = key === selected
              let cls = 'border-gray-200 dark:border-gray-700 hover:border-indigo-400 dark:hover:border-indigo-600 text-gray-700 dark:text-gray-300'
              if (selected) {
                if (isCorrect) cls = 'border-green-400 bg-green-50 dark:bg-green-950/30 text-green-700 dark:text-green-400'
                else if (isSelected) cls = 'border-red-400 bg-red-50 dark:bg-red-950/30 text-red-700 dark:text-red-400'
                else cls = 'border-gray-200 dark:border-gray-700 opacity-50 text-gray-500'
              }
              return (
                <button key={key} onClick={() => handleSelect(key)}
                  className={`w-full text-left px-4 py-3 rounded-xl border text-sm transition flex items-center gap-3 ${cls}`}>
                  <span className="font-bold w-5">{key}</span>
                  <span>{val}</span>
                  {selected && isCorrect && <CheckCircle className="w-4 h-4 ml-auto text-green-500" />}
                  {selected && isSelected && !isCorrect && <XCircle className="w-4 h-4 ml-auto text-red-500" />}
                </button>
              )
            })}
          </div>

          {selected && q.explanation && (
            <div className="mt-4 p-3 bg-blue-50 dark:bg-blue-950/30 rounded-lg text-xs text-blue-700 dark:text-blue-400">
              💡 {q.explanation}
            </div>
          )}
        </div>

        <div className="px-5 pb-5">
          <button onClick={handleNext} disabled={!selected}
            className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 text-white rounded-xl text-sm font-medium transition">
            {isLast ? 'Finish Quiz' : 'Next Question →'}
          </button>
        </div>
      </div>
    </div>
  )
}
