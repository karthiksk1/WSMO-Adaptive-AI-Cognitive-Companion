'use client'
import { useState } from 'react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import ConfidenceBadge from './ConfidenceBadge'
import ScoresSection from './ScoresSection'
import FeedbackButtons from './FeedbackButtons'
import LearningOverlay from './LearningOverlay'
import CodeBlock from './CodeBlock'
import MermaidDiagram from './MermaidDiagram'
import FollowUpSuggestions from './FollowUpSuggestions'
import { AlertTriangle, FileText, Copy, Check, RefreshCw, Volume2, VolumeX } from 'lucide-react'

export default function MessageBubble({ message, onRelatedTopicClick, onRegenerate, isLast }) {
  const [copied, setCopied] = useState(false)
  const [speaking, setSpeaking] = useState(false)
  const isUser = message.role === 'user'

  const handleCopy = () => {
    navigator.clipboard.writeText(message.content)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  const handleSpeak = () => {
    if (speaking) { window.speechSynthesis.cancel(); setSpeaking(false); return }
    const langMap = { Kannada:'kn-IN', Hindi:'hi-IN', Tamil:'ta-IN', Telugu:'te-IN', Malayalam:'ml-IN', Bengali:'bn-IN', Spanish:'es-ES', French:'fr-FR', German:'de-DE', Japanese:'ja-JP', Chinese:'zh-CN', Korean:'ko-KR', Arabic:'ar-SA' }
    const lang = localStorage.getItem('kiro_language') || 'English'
    const utterance = new SpeechSynthesisUtterance(message.content.replace(/[#*`]/g, ''))
    utterance.lang = langMap[lang] || 'en-US'
    utterance.onend = () => setSpeaking(false)
    utterance.onerror = () => setSpeaking(false)
    window.speechSynthesis.speak(utterance)
    setSpeaking(true)
  }

  // ── User message — right aligned, indigo pill ─────────────────────────────
  if (isUser) {
    const attachmentRegex = /^\[Attached: (.+?)\]\n?/g
    const attachedFiles = []
    let cleanContent = message.content
    let match
    while ((match = attachmentRegex.exec(message.content)) !== null) attachedFiles.push(match[1])
    cleanContent = message.content.replace(/^\[Attached: .+?\]\n?/gm, '').replace(/^\[Mode: .+?\] ?/gm, '').trim()

    return (
      <div className="flex justify-end mb-6">
        <div className="max-w-[75%] lg:max-w-[60%] space-y-1.5">
          {attachedFiles.map((fname, i) => (
            <div key={i} className="flex items-center gap-2 bg-indigo-50 dark:bg-indigo-900/30 border border-indigo-200 dark:border-indigo-700 rounded-xl px-3 py-2 ml-auto w-fit">
              <FileText className="w-3.5 h-3.5 text-indigo-500 flex-shrink-0" />
              <span className="text-xs text-indigo-700 dark:text-indigo-300 truncate">{fname}</span>
            </div>
          ))}
          {cleanContent && (
            <div className="bg-indigo-600 text-white px-4 py-3 rounded-2xl rounded-br-sm text-sm leading-relaxed shadow-md">
              {cleanContent}
            </div>
          )}
        </div>
      </div>
    )
  }

  const meta = message.meta

  // ── AI message — Claude style: no bubble, content on background ───────────
  return (
    <div className="mb-8 max-w-3xl">
      {/* Response text — soft backdrop for readability over any background */}
      <div className="prose-chat text-sm text-gray-800 dark:text-gray-200 leading-relaxed bg-white/70 dark:bg-gray-900/70 backdrop-blur-sm rounded-2xl px-4 py-3 shadow-sm">
        <ReactMarkdown
          remarkPlugins={[remarkGfm]}
          components={{
            code({ node, inline, className, children, ...props }) {
              const match = /language-(\w+)/.exec(className || '')
              const lang = match?.[1]
              // Render Mermaid diagrams
              if (lang === 'mermaid') {
                return <MermaidDiagram code={String(children).trim()} />
              }
              return !inline ? (
                <CodeBlock language={lang}>{children}</CodeBlock>
              ) : (
                <code className="bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded text-xs font-mono text-gray-800 dark:text-gray-200" {...props}>
                  {children}
                </code>
              )
            },
            p({ children }) {
              return <div className="mb-3 last:mb-0 leading-7">{children}</div>
            },
            h1({ children }) { return <h1 className="text-lg font-semibold text-gray-900 dark:text-white mt-5 mb-2">{children}</h1> },
            h2({ children }) {
              const text = String(children).toLowerCase()
              const colorMap = {
                python: 'border-blue-400 dark:border-blue-500 text-blue-700 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/30',
                java: 'border-orange-400 dark:border-orange-500 text-orange-700 dark:text-orange-400 bg-orange-50 dark:bg-orange-950/30',
                'c ': 'border-red-400 dark:border-red-500 text-red-700 dark:text-red-400 bg-red-50 dark:bg-red-950/30',
                javascript: 'border-yellow-400 dark:border-yellow-500 text-yellow-700 dark:text-yellow-400 bg-yellow-50 dark:bg-yellow-950/30',
                rust: 'border-orange-600 dark:border-orange-500 text-orange-800 dark:text-orange-400 bg-orange-50 dark:bg-orange-950/30',
                go: 'border-cyan-400 dark:border-cyan-500 text-cyan-700 dark:text-cyan-400 bg-cyan-50 dark:bg-cyan-950/30',
              }
              const match = Object.keys(colorMap).find(k => text.includes(k))
              const colorClass = match ? colorMap[match] : 'border-indigo-400 dark:border-indigo-500 text-indigo-700 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/30'
              return (
                <h2 className={`text-sm font-bold mt-6 mb-0 px-4 py-2.5 rounded-t-xl border-l-4 ${colorClass}`}>
                  {children}
                </h2>
              )
            },
            h3({ children }) {
              return (
                <h3 className="text-sm font-semibold text-indigo-700 dark:text-indigo-400 mt-4 mb-2 uppercase tracking-wide text-xs">
                  {children}
                </h3>
              )
            },
            ul({ children }) { return <ul className="list-disc pl-5 mb-3 space-y-1">{children}</ul> },
            ol({ children }) { return <ol className="list-decimal pl-5 mb-3 space-y-1">{children}</ol> },
            li({ children }) { return <li className="text-sm leading-6">{children}</li> },
            blockquote({ children }) { return <blockquote className="border-l-4 border-gray-300 dark:border-gray-600 pl-4 italic text-gray-600 dark:text-gray-400 my-3">{children}</blockquote> },
            table({ children }) {
              return (
                <div className="overflow-x-auto mb-6 rounded-b-xl rounded-tr-xl border border-gray-200 dark:border-gray-700 shadow-sm -mt-px">
                  <table className="min-w-full text-sm border-collapse">{children}</table>
                </div>
              )
            },
            thead({ children }) {
              return <thead className="bg-gray-50 dark:bg-gray-800/80">{children}</thead>
            },
            tbody({ children }) {
              return <tbody className="divide-y divide-gray-100 dark:divide-gray-800 bg-white dark:bg-gray-900">{children}</tbody>
            },
            th({ children }) {
              return (
                <th className="px-4 py-2.5 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide">
                  {children}
                </th>
              )
            },
            td({ children }) {
              const text = String(children)
              // Color ✅ pros green, ❌ cons red
              const isPos = text.startsWith('✅')
              const isNeg = text.startsWith('❌')
              return (
                <td className={`px-4 py-2.5 text-sm align-top
                  ${isPos ? 'text-green-700 dark:text-green-400' : ''}
                  ${isNeg ? 'text-red-600 dark:text-red-400' : ''}
                  ${!isPos && !isNeg ? 'text-gray-700 dark:text-gray-300' : ''}`}>
                  {children}
                </td>
              )
            },
            a({ href, children }) { return <a href={href} className="text-indigo-600 dark:text-indigo-400 underline underline-offset-2 hover:no-underline" target="_blank" rel="noopener noreferrer">{children}</a> },
            strong({ children }) { return <strong className="font-semibold text-gray-900 dark:text-white">{children}</strong> },
            hr() { return <hr className="border-gray-200 dark:border-gray-700 my-4" /> },
          }}
        >
          {message.content}
        </ReactMarkdown>

        {/* Streaming cursor */}
        {message.streaming && (
          <span className="inline-block w-0.5 h-4 bg-gray-600 dark:bg-gray-300 animate-pulse rounded-sm ml-0.5 align-middle" />
        )}
      </div>

      {/* Hallucination warning */}
      {meta?.hallucination_warning && !message.streaming && (
        <div className="flex items-center gap-2 mt-3 px-3 py-2 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 rounded-lg text-xs text-amber-700 dark:text-amber-400">
          <AlertTriangle className="w-3.5 h-3.5 flex-shrink-0" />
          This answer may contain uncertain information
        </div>
      )}

      {/* Confidence badge — inline, subtle */}
      {meta?.confidence && !message.streaming && (
        <div className="mt-2">
          <ConfidenceBadge classification={meta.confidence.classification} />
        </div>
      )}

      {/* Scores */}
      {meta?.judge_scores && !message.streaming && (
        <ScoresSection scores={meta.judge_scores} />
      )}

      {/* Action row — minimal, Claude-style */}
      {!message.streaming && (
        <div className="flex items-center gap-0.5 mt-3 -ml-1.5">
          {meta?.turn_id && <FeedbackButtons turnId={meta.turn_id} />}
          <button onClick={handleCopy}
            className="flex items-center gap-1 px-2 py-1.5 rounded-lg text-xs text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 transition">
            {copied ? <Check className="w-3.5 h-3.5 text-green-500" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? 'Copied' : 'Copy'}
          </button>
          <button onClick={handleSpeak}
            className={`p-1.5 rounded-lg text-xs transition ${speaking ? 'text-indigo-500 bg-indigo-50 dark:bg-indigo-950/30' : 'text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800'}`}
            title={speaking ? 'Stop' : 'Read aloud'}>
            {speaking ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
          </button>
          {onRegenerate && (
            <button onClick={onRegenerate}
              className="flex items-center gap-1 px-2 py-1.5 rounded-lg text-xs text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 transition">
              <RefreshCw className="w-3.5 h-3.5" />
              Retry
            </button>
          )}
        </div>
      )}

      {/* Learning overlay */}
      {meta?.learning_overlay && (
        <LearningOverlay overlay={meta.learning_overlay} onTopicClick={onRelatedTopicClick} />
      )}

      {/* Follow-up suggestions */}
      {isLast && !meta?.learning_overlay && !message.streaming && message.content && (
        <FollowUpSuggestions content={message.content} onSelect={onRelatedTopicClick} />
      )}
    </div>
  )
}
