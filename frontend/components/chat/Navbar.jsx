import { useState, useRef, useEffect } from 'react'
import { Menu, Lock, Sun, Moon, LogOut, ChevronDown, Download, SlidersHorizontal, Zap, BookOpen } from 'lucide-react'
import { useSupabaseAuth } from '../../lib/SupabaseAuthContext'
import LearningPanel from './LearningPanel'
import CustomPromptPanel from './CustomPromptPanel'
import BackgroundPicker from './BackgroundPicker'

const PERSONAS = [
  { value: null, label: 'Auto', emoji: '✨' },
  { value: 'explorer', label: 'Explorer', emoji: '🔭' },
  { value: 'achiever', label: 'Achiever', emoji: '🎯' },
  { value: 'analyst', label: 'Analyst', emoji: '📊' },
  { value: 'creator', label: 'Creator', emoji: '🎨' },
]

export default function Navbar({
  darkMode, onToggleDark,
  learningConfig, onLearningChange,
  privacyMode, onTogglePrivacy,
  onToggleSidebar,
  persona, onPersonaChange,
  onExport,
  onOpenHub,
  user,
}) {
  const { signOut } = useSupabaseAuth()
  const [userDropdown, setUserDropdown] = useState(false)
  const [personaDropdown, setPersonaDropdown] = useState(false)
  const [tokensToday, setTokensToday] = useState(null)
  const personaRef = useRef(null)
  const userRef = useRef(null)

  useEffect(() => {
    const handler = (e) => {
      if (personaRef.current && !personaRef.current.contains(e.target)) setPersonaDropdown(false)
      if (userRef.current && !userRef.current.contains(e.target)) setUserDropdown(false)
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [])

  // Fetch token usage
  useEffect(() => {
    const fetchUsage = async () => {
      try {
        const { getAccessToken } = await import('../../lib/supabase')
        const token = await getAccessToken()
        if (!token) return
        const res = await fetch(`${process.env.NEXT_PUBLIC_BACKEND_URL || 'http://localhost:8081'}/usage`, {
          headers: { Authorization: `Bearer ${token}` }
        })
        if (res.ok) {
          const d = await res.json()
          setTokensToday(d.today ?? 0)
        }
      } catch { /* silent */ }
    }
    fetchUsage()
  }, [])

  const currentPersona = PERSONAS.find(p => p.value === persona) || PERSONAS[0]

  return (
    <header className="flex items-center justify-between px-4 py-3 border-b border-gray-200/60 dark:border-gray-800 bg-[#f5f0e8] dark:bg-gray-900 flex-shrink-0 gap-2">
      <div className="flex items-center gap-2 min-w-0">
        <button onClick={onToggleSidebar} className="lg:hidden p-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 transition flex-shrink-0">
          <Menu className="w-5 h-5 text-gray-600 dark:text-gray-400" />
        </button>
        <span className="hidden sm:block font-semibold text-gray-900 dark:text-white truncate">WSMO AI</span>
        {privacyMode && (
          <span className="hidden sm:flex items-center gap-1 text-xs bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400 px-2 py-0.5 rounded-full flex-shrink-0">
            <Lock className="w-3 h-3" /> Private
          </span>
        )}
      </div>

      <div className="flex items-center gap-1">
        {/* Persona selector */}
        <div ref={personaRef} className="relative">
          <button onClick={() => setPersonaDropdown(p => !p)}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-800 transition text-xs font-medium text-gray-700 dark:text-gray-300">
            <span>{currentPersona.emoji}</span>
            <span className="hidden sm:block">{currentPersona.label}</span>
            <ChevronDown className="w-3 h-3 opacity-60" />
          </button>
          {personaDropdown && (
            <div className="absolute right-0 top-full mt-1 w-44 bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-xl shadow-xl z-[100] py-1">
              <p className="text-xs text-gray-400 px-3 py-1.5 uppercase tracking-wide font-medium">Persona</p>
              {PERSONAS.map(p => (
                <button key={String(p.value)} onClick={() => { onPersonaChange(p.value); setPersonaDropdown(false) }}
                  className={`w-full flex items-center gap-2 px-3 py-2 text-sm transition
                    ${persona === p.value || (p.value === null && persona === null)
                      ? 'bg-indigo-50 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-400'
                      : 'hover:bg-gray-50 dark:hover:bg-gray-800 text-gray-700 dark:text-gray-300'}`}>
                  <span>{p.emoji}</span>
                  <span>{p.label}</span>
                  {(persona === p.value || (p.value === null && persona === null)) && (
                    <span className="ml-auto text-xs">✓</span>
                  )}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Learning mode panel */}
        <LearningPanel learningConfig={learningConfig} onChange={onLearningChange} />

        {/* Learning Hub button */}
        {onOpenHub && (
          <button onClick={onOpenHub} title="Learning Hub"
            className="p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 text-gray-500 dark:text-gray-400 transition">
            <BookOpen className="w-4 h-4" />
          </button>
        )}

        {/* Privacy mode */}
        <button onClick={onTogglePrivacy} title="Privacy mode"
          className={`p-2 rounded-lg transition ${privacyMode ? 'bg-indigo-100 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-400' : 'hover:bg-gray-100 dark:hover:bg-gray-800 text-gray-500 dark:text-gray-400'}`}>
          <Lock className="w-4 h-4" />
        </button>

        {/* Token counter */}
        {tokensToday !== null && tokensToday !== undefined && (
          <div className="hidden sm:flex items-center gap-1 px-2 py-1 rounded-lg text-xs text-gray-400 dark:text-gray-500" title="Tokens used today">
            <Zap className="w-3 h-3" />
            <span>{Number(tokensToday).toLocaleString()}</span>
          </div>
        )}

        {/* Custom instructions — sliders icon */}
        <CustomPromptPanel icon="sliders" />

        {/* Background picker */}
        <BackgroundPicker />

        {/* Export */}
        {onExport && (
          <button onClick={onExport} title="Export chat"
            className="p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 text-gray-500 dark:text-gray-400 transition">
            <Download className="w-4 h-4" />
          </button>
        )}

        {/* Dark mode */}
        <button onClick={onToggleDark} title="Toggle dark mode"
          className="p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 text-gray-500 dark:text-gray-400 transition">
          {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
        </button>

        {/* User dropdown */}
        <div ref={userRef} className="relative ml-1">
          <button onClick={() => setUserDropdown(p => !p)}
            className="flex items-center gap-1.5 p-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 transition">
            <div className="w-7 h-7 rounded-full bg-indigo-600 flex items-center justify-center text-white text-xs font-medium">
              {user?.email?.[0]?.toUpperCase() || 'U'}
            </div>
            <ChevronDown className="w-3.5 h-3.5 text-gray-500" />
          </button>
          {userDropdown && (
            <div className="absolute right-0 top-full mt-1 w-52 bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-xl shadow-lg z-50 py-1">
              <div className="px-3 py-2 border-b border-gray-100 dark:border-gray-800">
                <p className="text-xs text-gray-500 dark:text-gray-400 truncate">{user?.email}</p>
              </div>
              <button onClick={() => { signOut(); setUserDropdown(false) }}
                className="w-full flex items-center gap-2 px-3 py-2 text-sm text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 transition">
                <LogOut className="w-4 h-4" /> Sign out
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  )
}
