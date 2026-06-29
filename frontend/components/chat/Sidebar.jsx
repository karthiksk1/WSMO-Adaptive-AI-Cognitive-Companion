'use client'
import { useState, useEffect } from 'react'
import { createPortal } from 'react-dom'
import { Plus, Trash2, Search, X, Pencil, Check, Settings } from 'lucide-react'
import { updateSessionTitle } from '../../lib/sessions'
import toast from 'react-hot-toast'

// ── Settings Modal ────────────────────────────────────────────────────────────

function Toggle({ value, onChange }) {
  return (
    <button
      onClick={() => onChange(!value)}
      className={`relative flex-shrink-0 w-11 h-6 rounded-full transition-colors duration-200 focus:outline-none
        ${value ? 'bg-indigo-600' : 'bg-gray-300 dark:bg-gray-600'}`}>
      <span className={`absolute top-1 left-1 w-4 h-4 bg-white rounded-full shadow-sm transition-transform duration-200
        ${value ? 'translate-x-5' : 'translate-x-0'}`} />
    </button>
  )
}

function SettingRow({ label, desc, children }) {
  return (
    <div className="flex items-center justify-between gap-4 py-1">
      <div className="min-w-0">
        <p className="text-sm font-medium text-gray-700 dark:text-gray-300">{label}</p>
        {desc && <p className="text-xs text-gray-400 dark:text-gray-500 mt-0.5">{desc}</p>}
      </div>
      {children && <div className="flex-shrink-0">{children}</div>}
    </div>
  )
}

function SettingsModal({ onClose }) {
  const [tab, setTab] = useState('general')
  const [mounted, setMounted] = useState(false)
  const [chatHistory, setChatHistory] = useState(true)
  const [storageMode, setStorageMode] = useState('local')
  const [ollamaUrl, setOllamaUrl] = useState('http://localhost:11434')
  const [ollamaModel, setOllamaModel] = useState('llama3.2:3b')
  const [ollamaEnabled, setOllamaEnabled] = useState(false)
  const [ollamaStatus, setOllamaStatus] = useState(null) // null | 'checking' | 'ok' | 'error' // 'local' | 'cloud'
  const [language, setLanguage] = useState('English')
  const [fontSize, setFontSize] = useState('Default')
  const [showScores, setShowScores] = useState(true)
  const [showFollowUps, setShowFollowUps] = useState(true)

  useEffect(() => {
    setMounted(true)
    setChatHistory(localStorage.getItem('kiro_chat_history') !== 'false')
    setStorageMode(localStorage.getItem('kiro_storage_mode') || 'local')
    setOllamaUrl(localStorage.getItem('kiro_ollama_url') || 'http://localhost:11434')
    setOllamaModel(localStorage.getItem('kiro_ollama_model') || 'llama3.2:3b')
    setOllamaEnabled(localStorage.getItem('kiro_ollama_enabled') === 'true')
    setLanguage(localStorage.getItem('kiro_language') || 'English')
    setFontSize(localStorage.getItem('kiro_font_size') || 'Default')
    setShowScores(localStorage.getItem('kiro_show_scores') !== 'false')
    setShowFollowUps(localStorage.getItem('kiro_show_followups') !== 'false')
  }, [])

  const save = async () => {
    const prevMode = localStorage.getItem('kiro_storage_mode') || 'local'
    localStorage.setItem('kiro_chat_history', chatHistory)
    localStorage.setItem('kiro_storage_mode', storageMode)
    localStorage.setItem('kiro_ollama_url', ollamaUrl)
    localStorage.setItem('kiro_ollama_model', ollamaModel)
    localStorage.setItem('kiro_ollama_enabled', ollamaEnabled)
    localStorage.setItem('kiro_language', language)
    localStorage.setItem('kiro_font_size', fontSize)
    localStorage.setItem('kiro_show_scores', showScores)
    localStorage.setItem('kiro_show_followups', showFollowUps)

    // Auto-migrate local → cloud when switching
    if (prevMode === 'local' && storageMode === 'cloud') {
      try {
        const { saveCloudSession } = await import('../../lib/api')
        const localSessions = JSON.parse(localStorage.getItem('kiro_sessions') || '[]')
        for (const s of localSessions) {
          await saveCloudSession(s.id, s.title || 'Conversation')
        }
        if (localSessions.length > 0) {
          toast.success(`✅ Migrated ${localSessions.length} chats to cloud`)
        }
      } catch {
        toast.error('Could not migrate to cloud — check connection')
      }
    }

    toast.success('Settings saved')
    onClose()
  }

  const clearAllChats = () => {
    if (window.confirm('Delete all conversations? This cannot be undone.')) {
      localStorage.removeItem('kiro_sessions')
      toast.success('All conversations deleted')
      onClose()
      window.location.reload()
    }
  }

  const TABS = [
    { id: 'general', label: 'General' },
    { id: 'appearance', label: 'Appearance' },
    { id: 'models', label: 'AI Models' },
    { id: 'data', label: 'Data controls' },
  ]

  const modal = (
    <div
      className="fixed inset-0 bg-black/50 z-[9999] flex items-center justify-center p-4"
      onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-2xl w-full max-w-lg border border-gray-200 dark:border-gray-700">

        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100 dark:border-gray-800">
          <h2 className="font-semibold text-gray-900 dark:text-white text-base">Settings</h2>
          <button onClick={onClose} className="p-1.5 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg transition">
            <X className="w-4 h-4 text-gray-500" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-gray-100 dark:border-gray-800 px-6">
          {TABS.map(t => (
            <button key={t.id} onClick={() => setTab(t.id)}
              className={`px-3 py-3 text-sm font-medium border-b-2 transition -mb-px mr-2
                ${tab === t.id
                  ? 'border-indigo-500 text-indigo-600 dark:text-indigo-400'
                  : 'border-transparent text-gray-500 hover:text-gray-700 dark:hover:text-gray-300'}`}>
              {t.label}
            </button>
          ))}
        </div>

        {/* Content */}
        <div className="px-6 py-5 space-y-4 min-h-[220px]">
          {tab === 'general' && (
            <>
              <SettingRow label="Language">
                <select value={language} onChange={e => setLanguage(e.target.value)}
                  className="text-sm bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg px-3 py-1.5 outline-none text-gray-700 dark:text-gray-300">
                  {['English','Hindi','Kannada','Tamil','Telugu','Malayalam','Bengali','Marathi','Gujarati','Punjabi','Urdu','Spanish','French','German','Portuguese','Italian','Russian','Japanese','Chinese','Korean','Arabic'].map(l => (
                    <option key={l}>{l}</option>
                  ))}
                </select>
              </SettingRow>
              <SettingRow label="Show quality scores" desc="Relevance, coherence, groundedness under each response">
                <Toggle value={showScores} onChange={setShowScores} />
              </SettingRow>
              <SettingRow label="Show follow-up suggestions" desc="Suggested questions after each AI response">
                <Toggle value={showFollowUps} onChange={setShowFollowUps} />
              </SettingRow>
            </>
          )}

          {tab === 'appearance' && (
            <>
              <SettingRow label="Font size">
                <select value={fontSize} onChange={e => setFontSize(e.target.value)}
                  className="text-sm bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg px-3 py-1.5 outline-none text-gray-700 dark:text-gray-300">
                  {['Small','Default','Large'].map(s => <option key={s}>{s}</option>)}
                </select>
              </SettingRow>
              <SettingRow
                label="Theme"
                desc="Use the sun/moon icon in the top navbar to toggle dark and light mode"
              />
            </>
          )}

          {tab === 'models' && (
            <>
              {/* Current backend info */}
              <div className="bg-indigo-50 dark:bg-indigo-950/30 rounded-xl p-3 mb-2">
                <p className="text-xs font-semibold text-indigo-700 dark:text-indigo-400 mb-1">Current AI Backend</p>
                <p className="text-xs text-gray-600 dark:text-gray-400">
                  Primary: <span className="font-medium">Groq (llama-3.3-70b)</span> — fast, cloud
                </p>
                <p className="text-xs text-gray-600 dark:text-gray-400">
                  Fallback: <span className="font-medium">Ollama (your PC)</span> — when Groq limit reached
                </p>
              </div>


              {/* Ollama toggle */}
              <SettingRow
                label="Use my Ollama as fallback"
                desc="When Groq daily limit is reached, use your local Ollama">
                <Toggle value={ollamaEnabled} onChange={setOllamaEnabled} />
              </SettingRow>

              {ollamaEnabled && (
                <div className="space-y-3 mt-2 p-3 bg-gray-50 dark:bg-gray-800 rounded-xl">
                  <div>
                    <label className="text-xs font-medium text-gray-600 dark:text-gray-400 block mb-1">
                      Ollama URL
                    </label>
                    <input
                      value={ollamaUrl}
                      onChange={e => setOllamaUrl(e.target.value)}
                      placeholder="http://localhost:11434"
                      className="w-full px-3 py-1.5 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 text-xs outline-none focus:border-indigo-400"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-medium text-gray-600 dark:text-gray-400 block mb-1">
                      Model name
                    </label>
                    <input
                      value={ollamaModel}
                      onChange={e => setOllamaModel(e.target.value)}
                      placeholder="llama3.2:3b"
                      className="w-full px-3 py-1.5 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 text-xs outline-none focus:border-indigo-400"
                    />
                    <p className="text-xs text-gray-400 mt-1">
                      Run: <code className="bg-gray-100 dark:bg-gray-700 px-1 rounded">ollama list</code> to see installed models
                    </p>
                  </div>

                  {/* Test connection */}
                  <button
                    onClick={async () => {
                      setOllamaStatus('checking')
                      try {
                        const res = await fetch(`${ollamaUrl}/api/tags`, { signal: AbortSignal.timeout(3000) })
                        if (res.ok) {
                          const data = await res.json()
                          const models = data.models?.map(m => m.name) || []
                          setOllamaStatus({ ok: true, models })
                        } else {
                          setOllamaStatus({ ok: false })
                        }
                      } catch {
                        setOllamaStatus({ ok: false })
                      }
                    }}
                    className="w-full py-1.5 text-xs bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg transition">
                    Test Connection
                  </button>

                  {ollamaStatus === 'checking' && (
                    <p className="text-xs text-gray-400 text-center">Checking...</p>
                  )}
                  {ollamaStatus?.ok && (
                    <div className="text-xs text-green-600 dark:text-green-400">
                      ✅ Connected! Models: {ollamaStatus.models?.slice(0, 3).join(', ')}
                    </div>
                  )}
                  {ollamaStatus?.ok === false && (
                    <p className="text-xs text-red-500">
                      ❌ Cannot connect. Make sure Ollama is running: <code>ollama serve</code>
                    </p>
                  )}
                </div>
              )}

              <div className="mt-3 p-3 bg-amber-50 dark:bg-amber-950/30 rounded-xl">
                <p className="text-xs font-semibold text-amber-700 dark:text-amber-400 mb-1">How it works</p>
                <p className="text-xs text-gray-600 dark:text-gray-400">
                  When Groq hits its daily limit (100K tokens), your assistant automatically switches to your local Ollama. No interruption — chat continues seamlessly.
                </p>
              </div>
            </>
          )}

          {tab === 'data' && (
            <>
              <SettingRow label="Save conversation history" desc="Store chats in your browser for future sessions">
                <Toggle value={chatHistory} onChange={setChatHistory} />
              </SettingRow>

              {/* Storage mode */}
              <SettingRow label="Chat storage" desc="Where to save your conversation history">
                <div className="flex rounded-lg border border-gray-200 dark:border-gray-700 overflow-hidden text-xs font-medium">
                  <button
                    onClick={() => {
                      if (storageMode === 'cloud') {
                        if (window.confirm('Switch to Local storage?\n\nYour cloud chats will no longer appear here. Download them first from Data controls if needed.')) {
                          setStorageMode('local')
                        }
                      } else {
                        setStorageMode('local')
                      }
                    }}
                    className={`px-3 py-1.5 transition ${storageMode === 'local'
                      ? 'bg-indigo-600 text-white'
                      : 'bg-white dark:bg-gray-800 text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-700'}`}>
                    💾 Local
                  </button>
                  <button
                    onClick={() => {
                      if (storageMode === 'local') {
                        const localSessions = JSON.parse(localStorage.getItem('kiro_sessions') || '[]')
                        if (localSessions.length > 0) {
                          if (window.confirm(`Switch to Cloud storage?\n\nYou have ${localSessions.length} local chat(s). They will be migrated to the cloud automatically.`)) {
                            setStorageMode('cloud')
                            // Migration happens on save
                          }
                        } else {
                          setStorageMode('cloud')
                        }
                      } else {
                        setStorageMode('cloud')
                      }
                    }}
                    className={`px-3 py-1.5 transition border-l border-gray-200 dark:border-gray-700 ${storageMode === 'cloud'
                      ? 'bg-indigo-600 text-white'
                      : 'bg-white dark:bg-gray-800 text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-700'}`}>
                    ☁️ Cloud
                  </button>
                </div>
              </SettingRow>

              {storageMode === 'cloud' && (
                <div className="text-xs text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/30 px-3 py-2.5 rounded-lg space-y-1">
                  <p className="font-medium">☁️ Cloud storage active</p>
                  <p className="text-indigo-500 dark:text-indigo-500">Chats sync to Supabase — accessible from any device when logged in. No upload needed to continue past conversations.</p>
                </div>
              )}
              {storageMode === 'local' && (
                <div className="text-xs text-gray-500 dark:text-gray-400 bg-gray-50 dark:bg-gray-800 px-3 py-2.5 rounded-lg space-y-1">
                  <p className="font-medium">💾 Local storage active</p>
                  <p>Chats saved in this browser only. To continue on another device, export and re-import the JSON file.</p>
                </div>
              )}

              {/* Local storage section */}
              <div className="pt-3 border-t border-gray-100 dark:border-gray-800">
                <p className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide mb-2">Local Storage</p>
                <div className="space-y-1">
                  <button onClick={() => {
                    const sessions = localStorage.getItem('kiro_sessions') || '[]'
                    const blob = new Blob([sessions], { type: 'application/json' })
                    const url = URL.createObjectURL(blob)
                    const a = document.createElement('a')
                    a.href = url
                    a.download = `kiro-chats-${new Date().toISOString().slice(0,10)}.json`
                    a.click()
                    URL.revokeObjectURL(url)
                    toast.success('Chats exported to your PC')
                  }}
                    className="w-full text-left px-3 py-2.5 rounded-lg text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 transition flex items-center justify-between">
                    <span>Export chats to PC</span>
                    <span className="text-xs text-gray-400">→ .json file</span>
                  </button>

                  <label className="w-full text-left px-3 py-2.5 rounded-lg text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 transition flex items-center justify-between cursor-pointer">
                    <span>Import chats from PC</span>
                    <span className="text-xs text-gray-400">← .json file</span>
                    <input type="file" accept=".json" className="hidden" onChange={e => {
                      const file = e.target.files?.[0]
                      if (!file) return
                      const reader = new FileReader()
                      reader.onload = ev => {
                        try {
                          const data = JSON.parse(ev.target.result)
                          if (Array.isArray(data)) {
                            const existing = JSON.parse(localStorage.getItem('kiro_sessions') || '[]')
                            const merged = [...data, ...existing.filter(s => !data.find(d => d.id === s.id))]
                            localStorage.setItem('kiro_sessions', JSON.stringify(merged))
                            toast.success(`Imported ${data.length} conversations`)
                          } else {
                            toast.error('Invalid file format')
                          }
                        } catch { toast.error('Could not read file') }
                      }
                      reader.readAsText(file)
                      e.target.value = ''
                    }} />
                  </label>
                </div>
              </div>

              <div className="pt-3 border-t border-gray-100 dark:border-gray-800 space-y-1">
                <button onClick={clearAllChats}
                  className="w-full text-left px-3 py-2.5 rounded-lg text-sm text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 transition">
                  Delete all conversations
                </button>
                <button onClick={() => { localStorage.removeItem('kiro_custom_prompt'); toast.success('Custom instructions cleared') }}
                  className="w-full text-left px-3 py-2.5 rounded-lg text-sm text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 transition">
                  Clear custom instructions
                </button>
              </div>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="flex justify-end gap-2 px-6 py-4 border-t border-gray-100 dark:border-gray-800">
          <button onClick={onClose} className="px-4 py-2 text-sm text-gray-500 hover:text-gray-700 dark:hover:text-gray-300 transition">
            Cancel
          </button>
          <button onClick={save} className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium rounded-lg transition">
            Save
          </button>
        </div>
      </div>
    </div>
  )

  if (!mounted) return null
  return createPortal(modal, document.body)
}

// ── Sidebar ───────────────────────────────────────────────────────────────────

export default function Sidebar({ sessions, activeSessionId, onNewChat, onSelectSession, onDeleteSession, onRenameSession, isOpen, onClose, userEmail }) {
  const [search, setSearch] = useState('')
  const [editingId, setEditingId] = useState(null)
  const [editTitle, setEditTitle] = useState('')
  const [showSettings, setShowSettings] = useState(false)
  const [debouncedSearch, setDebouncedSearch] = useState('')

  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search), 300)
    return () => clearTimeout(t)
  }, [search])

  const filtered = sessions.filter(s =>
    !debouncedSearch || s.title?.toLowerCase().includes(debouncedSearch.toLowerCase())
  )

  const startEdit = (e, s) => {
    e.stopPropagation()
    setEditingId(s.id)
    setEditTitle(s.title || '')
  }

  const confirmEdit = (e, id) => {
    e.stopPropagation()
    if (editTitle.trim()) onRenameSession(id, editTitle.trim())
    setEditingId(null)
  }

  return (
    <aside className={`
      fixed lg:static inset-y-0 left-0 z-30
      w-64 flex flex-col
      bg-[#f0ebe0] dark:bg-gray-950
      border-r border-gray-200/60 dark:border-gray-800
      transform transition-transform duration-200
      ${isOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}
    `}>
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-4">
        <span className="font-semibold text-gray-900 dark:text-white text-sm">WSMO AI</span>
        <button onClick={onClose} className="lg:hidden p-1 rounded hover:bg-gray-200 dark:hover:bg-gray-800">
          <X className="w-4 h-4 text-gray-500" />
        </button>
      </div>

      {/* Actions */}
      <div className="px-3 space-y-0.5">
        <button onClick={onNewChat}
          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg hover:bg-gray-200 dark:hover:bg-gray-800 text-sm text-gray-700 dark:text-gray-300 transition">
          <Plus className="w-4 h-4" />
          New chat
        </button>
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-400" />
          <input value={search} onChange={e => setSearch(e.target.value)}
            placeholder="Search chats..."
            className="w-full pl-8 pr-3 py-2 rounded-lg bg-transparent hover:bg-gray-200 dark:hover:bg-gray-800 text-sm text-gray-700 dark:text-gray-300 placeholder-gray-400 outline-none transition" />
        </div>
      </div>

      {/* Sessions */}
      <div className="flex-1 overflow-y-auto px-3 py-2 mt-2">
        {filtered.length === 0 ? (
          <p className="text-xs text-gray-400 dark:text-gray-600 text-center mt-6 px-2">
            {search ? 'No results' : 'Your conversations will appear here'}
          </p>
        ) : (
          <div>
            <p className="text-xs font-medium text-gray-400 dark:text-gray-600 px-2 py-1.5 uppercase tracking-wide">Recents</p>
            <div className="space-y-0.5">
              {filtered.map(s => (
                <div key={s.id}
                  className={`group flex items-center gap-1 px-2 py-2 rounded-lg cursor-pointer transition
                    ${s.id === activeSessionId
                      ? 'bg-gray-200 dark:bg-gray-800 text-gray-900 dark:text-white'
                      : 'hover:bg-gray-200 dark:hover:bg-gray-800 text-gray-600 dark:text-gray-400'}`}
                  onClick={() => editingId !== s.id && onSelectSession(s.id)}>

                  {editingId === s.id ? (
                    <input autoFocus value={editTitle} onChange={e => setEditTitle(e.target.value)}
                      onKeyDown={e => { if (e.key === 'Enter') confirmEdit(e, s.id); if (e.key === 'Escape') setEditingId(null) }}
                      onClick={e => e.stopPropagation()}
                      className="flex-1 text-sm bg-white dark:bg-gray-700 border border-indigo-400 rounded px-2 py-0.5 outline-none" />
                  ) : (
                    <span className="text-sm truncate flex-1">{s.title || 'New conversation'}</span>
                  )}

                  <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 flex-shrink-0">
                    {editingId === s.id ? (
                      <button onClick={e => confirmEdit(e, s.id)} className="p-1 hover:text-green-500 transition">
                        <Check className="w-3.5 h-3.5" />
                      </button>
                    ) : (
                      <button onClick={e => startEdit(e, s)} className="p-1 hover:text-indigo-500 transition">
                        <Pencil className="w-3 h-3" />
                      </button>
                    )}
                    <button onClick={e => { e.stopPropagation(); onDeleteSession(s.id) }}
                      className="p-1 hover:text-red-500 transition">
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Bottom — Settings */}
      <div className="border-t border-gray-200 dark:border-gray-800 px-3 py-3 space-y-0.5">
        <button onClick={() => setShowSettings(true)}
          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg hover:bg-gray-200 dark:hover:bg-gray-800 text-sm text-gray-600 dark:text-gray-400 transition">
          <Settings className="w-4 h-4" />
          Settings
        </button>
        {userEmail && process.env.NEXT_PUBLIC_ADMIN_EMAIL && userEmail === process.env.NEXT_PUBLIC_ADMIN_EMAIL && (
          <a href="/admin"
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg hover:bg-gray-200 dark:hover:bg-gray-800 text-sm text-gray-600 dark:text-gray-400 transition">
            <span className="text-xs">📊</span>
            Admin Dashboard
          </a>
        )}
      </div>

      {showSettings && <SettingsModal onClose={() => setShowSettings(false)} />}
    </aside>
  )
}
