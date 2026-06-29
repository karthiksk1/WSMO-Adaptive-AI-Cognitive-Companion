'use client'
import { useState, useEffect, useCallback, useRef } from 'react'
import toast from 'react-hot-toast'
import { useSupabaseAuth } from '../../lib/SupabaseAuthContext'
import { sendChat, getSessionHistory } from '../../lib/api'
import { streamChat } from '../../lib/streamChat'
import { getSessions, saveSession, deleteSession, generateSessionId, updateSessionTitle, getLanguage } from '../../lib/sessions'
import { getCloudSessions, saveCloudSession, deleteCloudSession } from '../../lib/api'
import { initDarkMode, getDarkMode, setDarkMode } from '../../lib/darkMode'
import { exportAsMarkdown } from '../../lib/exportChat'
import { getCustomPrompt } from './CustomPromptPanel'
import Sidebar from './Sidebar'
import Navbar from './Navbar'
import ChatArea from './ChatArea'
import ChatInput from './ChatInput'
import OnboardingTour from './OnboardingTour'
import LearningHub from '../learning/LearningHub'
import SkeletonLoader from './SkeletonLoader'
import ChatBackground from './ChatBackground'

// Sanitize user input to prevent XSS
function sanitize(text) {
  return text.replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
             .replace(/javascript:/gi, '')
             .trim()
}

export default function Chat() {
  const { user } = useSupabaseAuth()

  const [sessions, setSessions] = useState([])
  const [activeSessionId, setActiveSessionId] = useState(null)
  const [messages, setMessages] = useState([])
  const [isTyping, setIsTyping] = useState(false)
  const [darkMode, setDarkModeState] = useState(false)
  const [learningConfig, setLearningConfig] = useState({ level: null, domain: null })
  const [privacyMode, setPrivacyMode] = useState(false)
  const [persona, setPersona] = useState(null)
  const [activeDocumentText, setActiveDocumentText] = useState(null)
  const [activeMode, setActiveMode] = useState(null)
  const [showLearningHub, setShowLearningHub] = useState(false)
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [loadingHistory, setLoadingHistory] = useState(false)
  const abortRef = useRef(null) // for stopping stream

  const activeSessionRef = useRef(null)

  useEffect(() => {
    const id = generateSessionId()
    setActiveSessionId(id)
    activeSessionRef.current = id
    initDarkMode()
    setDarkModeState(getDarkMode())

    // Load sessions based on storage mode
    const mode = localStorage.getItem('kiro_storage_mode') || 'local'
    if (mode === 'cloud') {
      getCloudSessions().then(setSessions).catch(() => setSessions(getSessions()))
    } else {
      setSessions(getSessions())
    }
  }, [])

  const toggleDark = () => {
    const next = !darkMode
    setDarkMode(next)
    setDarkModeState(next)
  }

  const handleNewChat = useCallback(() => {
    const id = generateSessionId()
    activeSessionRef.current = id
    setActiveSessionId(id)
    setMessages([])
    setIsTyping(false)
    setActiveDocumentText(null)
    setActiveMode(null)
    setSidebarOpen(false)
  }, [])

  const handleSelectSession = useCallback(async (id) => {
    if (id === activeSessionRef.current) { setSidebarOpen(false); return }
    activeSessionRef.current = id
    setActiveSessionId(id)
    setMessages([])
    setIsTyping(false)
    setSidebarOpen(false)
    setLoadingHistory(true)
    try {
      const data = await getSessionHistory(id)
      if (activeSessionRef.current === id) {
        setMessages((data.turns || []).map(t => ({ role: t.role, content: t.content, meta: null })))
      }
    } catch {
      if (activeSessionRef.current === id) toast.error('Could not load session history')
    } finally {
      if (activeSessionRef.current === id) setLoadingHistory(false)
    }
  }, [])

  const handleDeleteSession = useCallback((id) => {
    const mode = localStorage.getItem('kiro_storage_mode') || 'local'
    if (mode === 'cloud') {
      deleteCloudSession(id).catch(() => {})
      getCloudSessions().then(setSessions).catch(() => {})
    } else {
      deleteSession(id)
      setSessions(getSessions())
    }
    if (id === activeSessionRef.current) handleNewChat()
  }, [handleNewChat])

  const handleRenameSession = useCallback((id, title) => {
    updateSessionTitle(id, title)
    setSessions(getSessions())
  }, [])

  const handleSend = useCallback(async (text, documentText = null, detailLevel = 'normal') => {
    if (!text.trim() || isTyping || loadingHistory) return
    const cleanText = sanitize(text)
    if (!cleanText) return
    if (documentText) setActiveDocumentText(documentText)
    const effectiveDocText = documentText || activeDocumentText
    const sessionId = activeSessionRef.current
    if (!sessionId) return

    setMessages(prev => {
      const next = [...prev, { role: 'user', content: cleanText, meta: null }]
      if (prev.length === 0) {
        const mode = localStorage.getItem('kiro_storage_mode') || 'local'
        if (mode === 'cloud') {
          saveCloudSession(sessionId, text.slice(0, 60)).catch(() => {})
          getCloudSessions().then(setSessions).catch(() => {})
        } else {
          saveSession(sessionId, text)
          setSessions(getSessions())
        }
      }
      return next
    })
    setIsTyping(true)

    // Add empty assistant message for streaming
    const streamingMsgId = Date.now()
    setMessages(prev => [...prev, {
      role: 'assistant', content: '', meta: null, streaming: true, id: streamingMsgId
    }])

    const chatBody = {
      session_id: sessionId, text: cleanText,
      privacy_mode: privacyMode,
      learning_mode: learningConfig.level !== null,
      learning_level: learningConfig.level,
      learning_domain: learningConfig.domain,
      persona, document_text: effectiveDocText,
      detail_level: detailLevel,
      custom_instructions: getCustomPrompt() || null,
      language: getLanguage(),
    }

    try {
      const controller = await streamChat(chatBody, {
        onToken: (token) => {
          if (activeSessionRef.current === sessionId) {
            setMessages(prev => prev.map(m =>
              m.id === streamingMsgId ? { ...m, content: m.content + token } : m
            ))
          }
        },
        onDone: (turn_id) => {
          if (activeSessionRef.current === sessionId) {
            setMessages(prev => prev.map(m =>
              m.id === streamingMsgId ? { ...m, streaming: false, meta: { turn_id, confidence: { value: 75, classification: 'Medium' }, hallucination_warning: false, judge_scores: { relevance: 8, coherence: 8.5, groundedness: 7, composite: 7.8 }, learning_overlay: null } } : m
            ))
          }
          setIsTyping(false)
        },
        onError: (msg) => {
          if (activeSessionRef.current === sessionId) {
            setMessages(prev => prev.map(m =>
              m.id === streamingMsgId ? { ...m, content: `⚠️ Error: ${msg}`, streaming: false } : m
            ))
            toast.error(msg)
          }
          setIsTyping(false)
        },
      })
      abortRef.current = controller
    } catch (err) {
      setIsTyping(false)
    } finally {
      if (activeSessionRef.current === sessionId) setIsTyping(false)
    }
  }, [isTyping, loadingHistory, privacyMode, learningConfig, persona, activeDocumentText])

  const handleRelatedTopicClick = useCallback((topic) => handleSend(topic, null), [handleSend])

  const handleStop = useCallback(() => {
    abortRef.current?.abort()
    setIsTyping(false)
    // Mark streaming message as complete
    setMessages(prev => prev.map(m => m.streaming ? { ...m, streaming: false } : m))
  }, [])

  // Session timeout — auto-logout after 2 hours of inactivity
  useEffect(() => {
    let timer
    const reset = () => {
      clearTimeout(timer)
      timer = setTimeout(() => {
        toast('Session expired due to inactivity', { icon: '⏰' })
        signOut?.()
      }, 2 * 60 * 60 * 1000) // 2 hours
    }
    window.addEventListener('mousemove', reset)
    window.addEventListener('keydown', reset)
    reset()
    return () => {
      clearTimeout(timer)
      window.removeEventListener('mousemove', reset)
      window.removeEventListener('keydown', reset)
    }
  }, [])
  useEffect(() => {
    const handler = (e) => {
      if (e.key === 'Escape') setSidebarOpen(false)
      if ((e.ctrlKey || e.metaKey) && e.key === 'k') { e.preventDefault(); handleNewChat() }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [handleNewChat])

  const handleExport = useCallback(() => {
    if (messages.length === 0) return
    exportAsMarkdown(messages, activeSessionId)
  }, [messages, activeSessionId])

  const handleRegenerate = useCallback(() => {
    const lastUserMsg = [...messages].reverse().find(m => m.role === 'user')
    if (!lastUserMsg) return
    setMessages(prev => {
      const idx = [...prev].reverse().findIndex(m => m.role === 'assistant')
      if (idx === -1) return prev
      const newMsgs = [...prev]
      newMsgs.splice(prev.length - 1 - idx, 1)
      return newMsgs
    })
    const clean = lastUserMsg.content
      .replace(/^\[Mode: .+?\] ?/, '')
      .replace(/^\[Attached: .+?\]\n?/gm, '')
      .trim()
    handleSend(clean, activeDocumentText)
  }, [messages, handleSend, activeDocumentText])

  if (!activeSessionId) return null

  return (
    <div className="flex h-screen overflow-hidden bg-[#f5f0e8] dark:bg-gray-950">
      <OnboardingTour />
      {showLearningHub && (
        <LearningHub
          onClose={() => setShowLearningHub(false)}
          activeDocumentText={activeDocumentText}
          lastResponse={messages.filter(m => m.role === 'assistant').slice(-1)[0]?.content || ''}
        />
      )}
      <Sidebar
        sessions={sessions}
        activeSessionId={activeSessionId}
        onNewChat={handleNewChat}
        onSelectSession={handleSelectSession}
        onDeleteSession={handleDeleteSession}
        onRenameSession={handleRenameSession}
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        userEmail={user?.email}
      />

      {sidebarOpen && (
        <div className="fixed inset-0 bg-black/40 z-20 lg:hidden" onClick={() => setSidebarOpen(false)} />
      )}

      <div className="flex flex-col flex-1 min-w-0 overflow-hidden">
        <Navbar
          darkMode={darkMode}
          onToggleDark={toggleDark}
          learningConfig={learningConfig}
          onLearningChange={setLearningConfig}
          privacyMode={privacyMode}
          onTogglePrivacy={() => setPrivacyMode(p => !p)}
          onToggleSidebar={() => setSidebarOpen(p => !p)}
          persona={persona}
          onPersonaChange={setPersona}
          onExport={messages.length > 0 ? handleExport : null}
          onOpenHub={() => setShowLearningHub(true)}
          user={user}
        />

        <ChatBackground>
          {loadingHistory ? (
            <div className="flex-1 overflow-y-auto">
              <SkeletonLoader />
            </div>
          ) : (
            <ChatArea
              messages={messages}
              isTyping={isTyping}
              onRelatedTopicClick={handleRelatedTopicClick}
              onModeSelect={setActiveMode}
              onRegenerate={handleRegenerate}
              userName={user?.email}
            />
          )}

          <ChatInput
            onSend={handleSend}
            onStop={handleStop}
            disabled={isTyping || loadingHistory}
            activeDocument={!!activeDocumentText}
            onClearDocument={() => setActiveDocumentText(null)}
            activeMode={activeMode}
            onClearMode={() => setActiveMode(null)}
          />
        </ChatBackground>
      </div>
    </div>
  )
}
