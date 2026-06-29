'use client'
import { useState, useEffect } from 'react'
import { BookOpen, Zap, Brain, PenTool, Calendar, X, Loader, Flame } from 'lucide-react'
import { getAccessToken } from '../../lib/supabase'
import FlashcardViewer from './FlashcardViewer'
import QuizMode from './QuizMode'
import toast from 'react-hot-toast'

const BACKEND = process.env.NEXT_PUBLIC_BACKEND_URL || 'http://localhost:8081'

async function api(path, method = 'GET', body = null) {
  const token = await getAccessToken()
  const res = await fetch(`${BACKEND}${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: body ? JSON.stringify(body) : null,
  })
  return res.json()
}

export default function LearningHub({ onClose, activeDocumentText, lastResponse }) {
  const [tab, setTab] = useState('flashcards')
  const [loading, setLoading] = useState(false)
  const [flashcards, setFlashcards] = useState([])
  const [quizQuestions, setQuizQuestions] = useState([])
  const [showFlashcards, setShowFlashcards] = useState(false)
  const [showQuiz, setShowQuiz] = useState(false)
  const [progress, setProgress] = useState(null)
  const [essay, setEssay] = useState('')
  const [essayFeedback, setEssayFeedback] = useState(null)
  const [examForm, setExamForm] = useState({ topic: '', date: '', chapters: '', hours: 3 })
  const [examPlan, setExamPlan] = useState(null)
  const [topic, setTopic] = useState('general')

  useEffect(() => {
    api('/progress').then(setProgress).catch(() => {})
    api('/streak').catch(() => {})
  }, [])

  const content = activeDocumentText || lastResponse || ''

  const generateFlashcards = async () => {
    if (!content) { toast.error('Upload a document or ask a question first'); return }
    setLoading(true)
    try {
      const data = await api('/flashcards/generate', 'POST', { content, topic, count: 10 })
      setFlashcards(data.flashcards || [])
      setShowFlashcards(true)
      toast.success(`Generated ${data.count} flashcards!`)
    } catch { toast.error('Failed to generate flashcards') }
    setLoading(false)
  }

  const generateQuiz = async () => {
    if (!content) { toast.error('Upload a document or ask a question first'); return }
    setLoading(true)
    try {
      const data = await api('/quiz/generate', 'POST', { content, topic, count: 5 })
      setQuizQuestions(data.questions || [])
      setShowQuiz(true)
    } catch { toast.error('Failed to generate quiz') }
    setLoading(false)
  }

  const getEssayFeedback = async () => {
    if (!essay.trim()) { toast.error('Paste your essay first'); return }
    setLoading(true)
    try {
      const data = await api('/essay/feedback', 'POST', { essay })
      setEssayFeedback(data)
    } catch { toast.error('Failed to get feedback') }
    setLoading(false)
  }

  const generateExamPlan = async () => {
    if (!examForm.topic || !examForm.date) { toast.error('Fill in topic and exam date'); return }
    setLoading(true)
    try {
      const chapters = examForm.chapters.split(',').map(c => c.trim()).filter(Boolean)
      const data = await api('/exam/plan', 'POST', {
        topic: examForm.topic, exam_date: examForm.date,
        chapters, hours_per_day: examForm.hours
      })
      setExamPlan(data)
    } catch { toast.error('Failed to generate plan') }
    setLoading(false)
  }

  const TABS = [
    { id: 'flashcards', label: 'Flashcards', icon: Zap },
    { id: 'quiz', label: 'Quiz', icon: Brain },
    { id: 'essay', label: 'Essay', icon: PenTool },
    { id: 'exam', label: 'Exam Plan', icon: Calendar },
    { id: 'progress', label: 'Progress', icon: Flame },
  ]

  return (
    <>
      <div className="fixed inset-0 bg-black/50 z-[9998] flex items-center justify-center p-4">
        <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-2xl w-full max-w-2xl max-h-[85vh] flex flex-col border border-gray-200 dark:border-gray-700">
          {/* Header */}
          <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100 dark:border-gray-800 flex-shrink-0">
            <div className="flex items-center gap-2">
              <BookOpen className="w-5 h-5 text-indigo-500" />
              <h2 className="font-semibold text-gray-900 dark:text-white">Learning Hub</h2>
            </div>
            <button onClick={onClose} className="p-1.5 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg transition">
              <X className="w-4 h-4 text-gray-500" />
            </button>
          </div>

          {/* Tabs */}
          <div className="flex border-b border-gray-100 dark:border-gray-800 px-4 flex-shrink-0 overflow-x-auto">
            {TABS.map(t => (
              <button key={t.id} onClick={() => setTab(t.id)}
                className={`flex items-center gap-1.5 px-3 py-3 text-xs font-medium border-b-2 transition whitespace-nowrap -mb-px
                  ${tab === t.id ? 'border-indigo-500 text-indigo-600 dark:text-indigo-400' : 'border-transparent text-gray-500 hover:text-gray-700 dark:hover:text-gray-300'}`}>
                <t.icon className="w-3.5 h-3.5" />
                {t.label}
              </button>
            ))}
          </div>

          {/* Content */}
          <div className="flex-1 overflow-y-auto p-5">

            {/* Flashcards tab */}
            {tab === 'flashcards' && (
              <div className="space-y-4">
                <p className="text-sm text-gray-500 dark:text-gray-400">
                  Generate flashcards from your uploaded document or last AI response.
                </p>
                <div>
                  <label className="text-xs font-medium text-gray-600 dark:text-gray-400 mb-1 block">Topic (optional)</label>
                  <input value={topic} onChange={e => setTopic(e.target.value)} placeholder="e.g. Machine Learning"
                    className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-sm outline-none focus:border-indigo-400" />
                </div>
                <button onClick={generateFlashcards} disabled={loading || !content}
                  className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 text-white rounded-xl text-sm font-medium transition flex items-center justify-center gap-2">
                  {loading ? <Loader className="w-4 h-4 animate-spin" /> : <Zap className="w-4 h-4" />}
                  Generate 10 Flashcards
                </button>
                {!content && (
                  <p className="text-xs text-amber-600 dark:text-amber-400 text-center">
                    ⚠️ Upload a PDF or ask a question first to generate flashcards
                  </p>
                )}
                {flashcards.length > 0 && (
                  <button onClick={() => setShowFlashcards(true)}
                    className="w-full py-2 border border-indigo-300 dark:border-indigo-700 text-indigo-600 dark:text-indigo-400 rounded-xl text-sm hover:bg-indigo-50 dark:hover:bg-indigo-950/30 transition">
                    View {flashcards.length} flashcards →
                  </button>
                )}
              </div>
            )}

            {/* Quiz tab */}
            {tab === 'quiz' && (
              <div className="space-y-4">
                <p className="text-sm text-gray-500 dark:text-gray-400">
                  Test yourself with MCQ questions generated from your content.
                </p>
                <button onClick={generateQuiz} disabled={loading || !content}
                  className="w-full py-2.5 bg-purple-600 hover:bg-purple-700 disabled:opacity-40 text-white rounded-xl text-sm font-medium transition flex items-center justify-center gap-2">
                  {loading ? <Loader className="w-4 h-4 animate-spin" /> : <Brain className="w-4 h-4" />}
                  Start 5-Question Quiz
                </button>
                {!content && (
                  <p className="text-xs text-amber-600 dark:text-amber-400 text-center">
                    ⚠️ Upload a PDF or ask a question first
                  </p>
                )}
              </div>
            )}

            {/* Essay tab */}
            {tab === 'essay' && (
              <div className="space-y-4">
                <p className="text-sm text-gray-500 dark:text-gray-400">
                  Get structured feedback on your essay — no rewriting, just coaching.
                </p>
                <textarea value={essay} onChange={e => setEssay(e.target.value)}
                  placeholder="Paste your essay here..."
                  rows={6}
                  className="w-full px-3 py-2.5 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-sm outline-none focus:border-indigo-400 resize-none" />
                <button onClick={getEssayFeedback} disabled={loading || !essay.trim()}
                  className="w-full py-2.5 bg-orange-500 hover:bg-orange-600 disabled:opacity-40 text-white rounded-xl text-sm font-medium transition flex items-center justify-center gap-2">
                  {loading ? <Loader className="w-4 h-4 animate-spin" /> : <PenTool className="w-4 h-4" />}
                  Get Feedback
                </button>
                {essayFeedback && !essayFeedback.error && (
                  <div className="space-y-3">
                    <div className="grid grid-cols-3 gap-2">
                      {[['Thesis', essayFeedback.thesis_score], ['Argument', essayFeedback.argument_score], ['Clarity', essayFeedback.clarity_score]].map(([label, score]) => (
                        <div key={label} className="bg-gray-50 dark:bg-gray-800 rounded-xl p-3 text-center">
                          <p className="text-xs text-gray-500 mb-1">{label}</p>
                          <p className={`text-lg font-bold ${score >= 7 ? 'text-green-600' : score >= 5 ? 'text-yellow-600' : 'text-red-600'}`}>{score}/10</p>
                        </div>
                      ))}
                    </div>
                    {essayFeedback.strengths?.length > 0 && (
                      <div className="bg-green-50 dark:bg-green-950/30 rounded-xl p-3">
                        <p className="text-xs font-semibold text-green-700 dark:text-green-400 mb-1">✅ Strengths</p>
                        {essayFeedback.strengths.map((s, i) => <p key={i} className="text-xs text-gray-700 dark:text-gray-300">• {s}</p>)}
                      </div>
                    )}
                    {essayFeedback.suggestions?.length > 0 && (
                      <div className="bg-blue-50 dark:bg-blue-950/30 rounded-xl p-3">
                        <p className="text-xs font-semibold text-blue-700 dark:text-blue-400 mb-1">💡 Suggestions</p>
                        {essayFeedback.suggestions.map((s, i) => <p key={i} className="text-xs text-gray-700 dark:text-gray-300">• {s}</p>)}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Exam Plan tab */}
            {tab === 'exam' && (
              <div className="space-y-4">
                <p className="text-sm text-gray-500 dark:text-gray-400">
                  Generate a day-by-day study plan for your upcoming exam.
                </p>
                <div className="space-y-3">
                  <input value={examForm.topic} onChange={e => setExamForm(f => ({ ...f, topic: e.target.value }))}
                    placeholder="Subject (e.g. Operating Systems)"
                    className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-sm outline-none focus:border-indigo-400" />
                  <input type="date" value={examForm.date} onChange={e => setExamForm(f => ({ ...f, date: e.target.value }))}
                    className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-sm outline-none focus:border-indigo-400" />
                  <input value={examForm.chapters} onChange={e => setExamForm(f => ({ ...f, chapters: e.target.value }))}
                    placeholder="Topics/chapters (comma separated)"
                    className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-sm outline-none focus:border-indigo-400" />
                  <div className="flex items-center gap-2">
                    <label className="text-xs text-gray-500 whitespace-nowrap">Hours/day:</label>
                    <input type="number" min={1} max={12} value={examForm.hours}
                      onChange={e => setExamForm(f => ({ ...f, hours: parseInt(e.target.value) }))}
                      className="w-20 px-3 py-2 rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-sm outline-none focus:border-indigo-400" />
                  </div>
                </div>
                <button onClick={generateExamPlan} disabled={loading}
                  className="w-full py-2.5 bg-green-600 hover:bg-green-700 disabled:opacity-40 text-white rounded-xl text-sm font-medium transition flex items-center justify-center gap-2">
                  {loading ? <Loader className="w-4 h-4 animate-spin" /> : <Calendar className="w-4 h-4" />}
                  Generate Study Plan
                </button>
                {examPlan?.days?.length > 0 && (
                  <div className="space-y-2">
                    {examPlan.days.map((day, i) => (
                      <div key={i} className="bg-gray-50 dark:bg-gray-800 rounded-xl p-3">
                        <div className="flex items-center justify-between mb-1">
                          <p className="text-xs font-semibold text-gray-700 dark:text-gray-300">{day.date}</p>
                          <span className="text-xs text-indigo-500">{day.hours}h</span>
                        </div>
                        <p className="text-xs font-medium text-indigo-600 dark:text-indigo-400 mb-1">{day.focus}</p>
                        {day.tasks?.map((t, j) => <p key={j} className="text-xs text-gray-500">• {t}</p>)}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Progress tab */}
            {tab === 'progress' && (
              <div className="space-y-4">
                {progress ? (
                  <>
                    {/* Streak */}
                    <div className="bg-gradient-to-r from-orange-500 to-red-500 rounded-2xl p-4 text-white">
                      <div className="flex items-center gap-2 mb-1">
                        <Flame className="w-5 h-5" />
                        <span className="font-semibold">Learning Streak</span>
                      </div>
                      <p className="text-3xl font-bold">{progress.streak?.current_streak || 0} days</p>
                      <p className="text-sm opacity-80">Best: {progress.streak?.longest_streak || 0} days · {progress.streak?.total_sessions || 0} total sessions</p>
                    </div>

                    {/* Stats grid */}
                    <div className="grid grid-cols-2 gap-3">
                      <div className="bg-indigo-50 dark:bg-indigo-950/30 rounded-xl p-4 text-center">
                        <p className="text-2xl font-bold text-indigo-600 dark:text-indigo-400">{progress.flashcards_created}</p>
                        <p className="text-xs text-gray-500 mt-1">Flashcards created</p>
                      </div>
                      <div className="bg-purple-50 dark:bg-purple-950/30 rounded-xl p-4 text-center">
                        <p className="text-2xl font-bold text-purple-600 dark:text-purple-400">{progress.quiz_average}%</p>
                        <p className="text-xs text-gray-500 mt-1">Quiz average</p>
                      </div>
                    </div>

                    {/* Recent quizzes */}
                    {progress.recent_quizzes?.length > 0 && (
                      <div>
                        <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">Recent Quizzes</p>
                        <div className="space-y-2">
                          {progress.recent_quizzes.map((q, i) => (
                            <div key={i} className="flex items-center justify-between bg-gray-50 dark:bg-gray-800 rounded-xl px-3 py-2">
                              <span className="text-sm text-gray-700 dark:text-gray-300">{q.topic}</span>
                              <span className={`text-sm font-medium ${(q.score/q.total) >= 0.6 ? 'text-green-600' : 'text-red-500'}`}>
                                {q.score}/{q.total}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </>
                ) : (
                  <div className="flex items-center justify-center h-32">
                    <Loader className="w-5 h-5 animate-spin text-indigo-500" />
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {showFlashcards && <FlashcardViewer cards={flashcards} onClose={() => setShowFlashcards(false)} />}
      {showQuiz && (
        <QuizMode
          questions={quizQuestions}
          topic={topic}
          onClose={() => setShowQuiz(false)}
          onResult={async (res) => {
            try {
              await api('/quiz/result', 'POST', {
                topic, score: res.score, total: res.total,
                wrong_answers: res.wrong.map(w => ({ question: w.question, selected: w.selected, correct: w.correct }))
              })
            } catch {}
          }}
        />
      )}
    </>
  )
}
