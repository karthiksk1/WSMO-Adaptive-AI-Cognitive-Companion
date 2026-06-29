import { useState, useRef, useCallback } from 'react'
import { Send, Paperclip, X, FileText, AlertCircle, Square } from 'lucide-react'
import toast from 'react-hot-toast'
import { ingestDocument } from '../../lib/api'
import DetailSelector from './DetailSelector'
import VoiceInput from './VoiceInput'

export default function ChatInput({ onSend, onStop, disabled, activeDocument, onClearDocument, activeMode, onClearMode }) {
  const [text, setText] = useState('')
  const [attachments, setAttachments] = useState([])
  const [uploading, setUploading] = useState(false)
  const [detailLevel, setDetailLevel] = useState('normal')
  const fileRef = useRef(null)
  const textareaRef = useRef(null)

  const handleVoiceTranscript = (transcript) => {
    // Put transcript in the text box so user can review/edit before sending
    setText(prev => prev ? prev + ' ' + transcript : transcript)
    if (textareaRef.current) {
      textareaRef.current.focus()
      textareaRef.current.style.height = 'auto'
      textareaRef.current.style.height = Math.min(textareaRef.current.scrollHeight, 160) + 'px'
    }
  }

  const handleSend = useCallback(() => {
    if ((!text.trim() && attachments.length === 0) || disabled || uploading) return
    // Block send if any attachment failed
    const failedAttachments = attachments.filter(a => a.status === 'error')
    if (failedAttachments.length > 0) {
      toast.error('Remove failed attachments before sending')
      return
    }

    // Block send if any attachment is still uploading
    const pendingAttachments = attachments.filter(a => a.status === 'uploading')
    if (pendingAttachments.length > 0) {
      toast.error('Please wait for uploads to finish')
      return
    }

    const attachmentNote = attachments.length > 0
      ? attachments.map(a => `[Attached: ${a.name}]`).join(' ') + '\n'
      : ''
    const modeNote = activeMode ? `[Mode: ${activeMode.label}] ` : ''
    const docTexts = attachments
      .filter(a => a.status === 'done' && a.fullText)
      .map(a => `=== ${a.name} ===\n${a.fullText}`)
      .join('\n\n')

    onSend((modeNote + attachmentNote + text).trim(), docTexts || null, detailLevel)
    setText('')
    setAttachments([])
    if (textareaRef.current) textareaRef.current.style.height = 'auto'
  }, [text, attachments, disabled, uploading, onSend])

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSend()
    }
  }

  const handleInput = (e) => {
    setText(e.target.value)
    e.target.style.height = 'auto'
    e.target.style.height = Math.min(e.target.scrollHeight, 160) + 'px'
  }

  const handleFileChange = async (e) => {
    const files = Array.from(e.target.files || [])
    if (!files.length) return
    e.target.value = ''

    // Warn if adding more docs when one already active
    if (activeDocument && files.length > 0) {
      const confirmed = window.confirm(
        '⚠️ You already have a document active in this session.\n\n' +
        'Adding more documents will use significantly more tokens per message and may hit rate limits faster.\n\n' +
        'Do you want to continue?'
      )
      if (!confirmed) return
    }

    // Warn if uploading multiple files at once
    if (files.length > 1) {
      const confirmed = window.confirm(
        `⚠️ You're uploading ${files.length} documents at once.\n\n` +
        'All document text will be sent with every message, which uses a lot of tokens.\n\n' +
        'Do you want to continue?'
      )
      if (!confirmed) return
    }

    for (const file of files) {
      const id = Math.random().toString(36).slice(2)
      // Add pending attachment
      setAttachments(prev => [...prev, { id, name: file.name, status: 'uploading', chunks: 0 }])
      setUploading(true)

      try {
        const data = await ingestDocument(file)
        setAttachments(prev => prev.map(a =>
          a.id === id ? {
            ...a,
            status: 'done',
            chunks: data.chunks_stored,
            pages: data.pages,
            fullText: data.full_text  // store full text for direct injection
          } : a
        ))
        toast.success(`"${file.name}" ready — ${data.pages || '?'} pages indexed`)
      } catch (err) {
        const msg = err?.response?.data?.detail || err.message
        setAttachments(prev => prev.map(a =>
          a.id === id ? { ...a, status: 'error', error: msg } : a
        ))
        toast.error(`Upload failed: ${msg}`)
      } finally {
        setUploading(false)
      }
    }
  }

  const removeAttachment = (id) => {
    setAttachments(prev => prev.filter(a => a.id !== id))
  }

  const canSend = (text.trim() || attachments.some(a => a.status === 'done')) && !disabled && !uploading

  return (
    <div className="border-t border-gray-200/60 dark:border-gray-800 bg-[#f5f0e8] dark:bg-gray-900 px-4 py-4 flex-shrink-0">
      <div className="max-w-2xl mx-auto">
        <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-2xl shadow-sm focus-within:border-gray-400 dark:focus-within:border-gray-500 transition">

          {/* Mode pill + Attachments row */}
          {(activeMode || attachments.length > 0) && (
            <div className="flex flex-wrap gap-2 px-3 pt-3">
              {/* Active mode pill */}
              {activeMode && (
                <div className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border ${activeMode.color}`}>
                  <span>{activeMode.emoji}</span>
                  <span>{activeMode.label}</span>
                  <button onClick={onClearMode} className="ml-0.5 hover:opacity-70 transition">
                    <X className="w-3 h-3" />
                  </button>
                </div>
              )}
              {attachments.map(a => (
                <div key={a.id}
                  className={`flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-medium border max-w-[200px]
                    ${a.status === 'done' ? 'bg-white dark:bg-gray-900 border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-300'
                    : a.status === 'error' ? 'bg-red-50 dark:bg-red-950/30 border-red-200 dark:border-red-800 text-red-600 dark:text-red-400'
                    : 'bg-indigo-50 dark:bg-indigo-950/30 border-indigo-200 dark:border-indigo-700 text-indigo-600 dark:text-indigo-400'}`}>

                  {a.status === 'uploading' ? (
                    <div className="w-4 h-4 border-2 border-indigo-400 border-t-transparent rounded-full animate-spin flex-shrink-0" />
                  ) : a.status === 'error' ? (
                    <AlertCircle className="w-4 h-4 flex-shrink-0" />
                  ) : (
                    <FileText className="w-4 h-4 flex-shrink-0 text-indigo-500" />
                  )}

                  <div className="min-w-0">
                    <p className="truncate">{a.name}</p>
                    {a.status === 'done' && (
                      <p className="text-gray-400 dark:text-gray-500 font-normal">
                        {a.pages ? `${a.pages} pages · ` : ''}{a.chunks} chunks
                      </p>
                    )}
                    {a.status === 'error' && (
                      <p className="font-normal truncate">{a.error}</p>
                    )}
                  </div>

                  <button onClick={() => removeAttachment(a.id)}
                    className="ml-1 p-0.5 rounded hover:bg-gray-200 dark:hover:bg-gray-700 flex-shrink-0 transition">
                    <X className="w-3 h-3" />
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* Input row */}
          <div className="flex items-end gap-2 px-3 py-2">
            <input
              ref={fileRef}
              type="file"
              accept=".pdf,.txt,.md,.csv"
              multiple
              className="hidden"
              onChange={handleFileChange}
            />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              disabled={uploading}
              title="Attach file"
              className="p-1.5 text-gray-400 hover:text-indigo-500 dark:hover:text-indigo-400 transition flex-shrink-0 mb-0.5 disabled:opacity-40">
              <Paperclip className="w-4 h-4" />
            </button>

            <textarea
              ref={textareaRef}
              value={text}
              onChange={handleInput}
              onKeyDown={handleKeyDown}
              placeholder={attachments.length > 0 ? "Ask about the document..." : "Message WSMO AI..."}
              rows={1}
              disabled={disabled}
              className="flex-1 bg-transparent resize-none outline-none text-sm text-gray-900 dark:text-white placeholder-gray-400 dark:placeholder-gray-500 py-1.5 max-h-40 min-w-0"
            />

            <div className="flex items-center gap-1.5 flex-shrink-0 mb-0.5">
              <VoiceInput onTranscript={handleVoiceTranscript} disabled={disabled} />
              <DetailSelector value={detailLevel} onChange={setDetailLevel} />
              {disabled && onStop ? (
                <button type="button" onClick={onStop}
                  className="p-1.5 bg-red-500 hover:bg-red-600 text-white rounded-lg transition flex-shrink-0"
                  title="Stop generating (Esc)">
                  <Square className="w-4 h-4" />
                </button>
              ) : (
                <button type="button" onClick={handleSend} disabled={!canSend}
                  className="p-1.5 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 disabled:cursor-not-allowed text-white rounded-lg transition flex-shrink-0">
                  <Send className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        </div>

        <p className="text-center text-xs text-gray-400 dark:text-gray-600 mt-2">
          {activeDocument ? (
            <span className="inline-flex items-center gap-1 text-indigo-500 dark:text-indigo-400">
              <FileText className="w-3 h-3" />
              Document active in this session ·{' '}
              <button onClick={onClearDocument} className="underline hover:no-underline">clear</button>
            </span>
          ) : (
            'Supports PDF, TXT, MD, CSV · WSMO AI can make mistakes'
          )}
        </p>
      </div>
    </div>
  )
}
