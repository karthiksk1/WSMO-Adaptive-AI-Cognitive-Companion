'use client'
import { useState, useEffect, useRef } from 'react'
import { Image, Video, Trash2, SlidersHorizontal } from 'lucide-react'
import toast from 'react-hot-toast'

const THEMES = [
  { id: 'default',  label: 'Default',        emoji: '⬜', preview: 'bg-[#f5f0e8] dark:bg-gray-950' },
  { id: 'stars',    label: 'Night Sky ✨',    emoji: '🌠', preview: 'bg-gradient-to-b from-[#0a0a1a] to-[#1a0a2e]' },
  { id: 'cherry',   label: 'Cherry Blossom', emoji: '🌸', preview: 'bg-gradient-to-br from-pink-100 to-pink-200' },
  { id: 'rain',     label: 'Rainy Night',    emoji: '🌧️', preview: 'bg-gradient-to-b from-[#1a2a3a] to-[#2c3e50]' },
  { id: 'aurora',   label: 'Aurora',         emoji: '🌌', preview: 'bg-[#0a0f1e]' },
  { id: 'bubbles',  label: 'Bubbles',        emoji: '🫧', preview: 'bg-gradient-to-br from-indigo-900 to-purple-900' },
  { id: 'mesh',     label: 'Mesh Gradient',  emoji: '🔮', preview: 'bg-gradient-to-br from-indigo-500 via-purple-500 to-pink-500' },
]

function getConfig() {
  try { return JSON.parse(localStorage.getItem('kiro_bg_config') || 'null') } catch { return null }
}

function saveConfig(cfg) {
  localStorage.setItem('kiro_bg_config', JSON.stringify(cfg))
  window.dispatchEvent(new Event('kiro_bg_change'))
}

export default function BackgroundPicker() {
  const [open, setOpen] = useState(false)
  const [config, setConfig] = useState(getConfig)
  const [tab, setTab] = useState('themes') // 'themes' | 'custom' | 'adjust'
  const fileRef = useRef(null)
  const panelRef = useRef(null)

  const theme   = config?.theme   ?? 'default'
  const opacity = config?.opacity ?? 0.85
  const blur    = config?.blur    ?? 0
  const hasCustom = !!config?.customSrc

  useEffect(() => {
    const handler = (e) => {
      if (panelRef.current && !panelRef.current.contains(e.target)) setOpen(false)
    }
    if (open) document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [open])

  const applyTheme = (id) => {
    const next = { ...(config || {}), theme: id, customSrc: null, isVideo: false }
    setConfig(next)
    saveConfig(next)
  }

  const handleFile = (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    if (file.size > 20 * 1024 * 1024) { toast.error('File too large — max 20 MB'); return }
    const isVideo = file.type.startsWith('video/')
    const reader = new FileReader()
    reader.onload = (ev) => {
      const next = { ...(config || {}), theme: 'custom', customSrc: ev.target.result, isVideo }
      setConfig(next)
      saveConfig(next)
      toast.success(`${isVideo ? 'Video' : 'Photo'} background set!`)
    }
    reader.readAsDataURL(file)
    e.target.value = ''
  }

  const clearCustom = () => {
    const next = { ...(config || {}), theme: 'default', customSrc: null, isVideo: false }
    setConfig(next)
    saveConfig(next)
    toast.success('Background cleared')
  }

  const updateSlider = (key, val) => {
    const next = { ...(config || {}), [key]: val }
    setConfig(next)
    saveConfig(next)
  }

  const activeTheme = THEMES.find(t => t.id === theme) || THEMES[0]

  return (
    <div ref={panelRef} className="relative">
      {/* Trigger button */}
      <button
        onClick={() => setOpen(p => !p)}
        title="Chat background"
        className={`p-2 rounded-lg transition text-sm flex items-center gap-1.5
          ${open || theme !== 'default' || hasCustom
            ? 'bg-indigo-100 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-400'
            : 'hover:bg-gray-100 dark:hover:bg-gray-800 text-gray-500 dark:text-gray-400'}`}>
        <span className="text-base leading-none">{hasCustom ? '🖼️' : activeTheme.emoji}</span>
      </button>

      {open && (
        <div className="absolute right-0 top-full mt-2 w-72 bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-2xl shadow-2xl z-[200] overflow-hidden">
          {/* Header */}
          <div className="px-4 py-3 border-b border-gray-100 dark:border-gray-800">
            <p className="text-sm font-semibold text-gray-900 dark:text-white">Chat Background</p>
            <p className="text-xs text-gray-400 mt-0.5">Themes, photos & videos</p>
          </div>

          {/* Tabs */}
          <div className="flex border-b border-gray-100 dark:border-gray-800 px-2">
            {[['themes','🎨 Themes'],['custom','📁 Custom'],['adjust','⚙️ Adjust']].map(([id, label]) => (
              <button key={id} onClick={() => setTab(id)}
                className={`px-3 py-2.5 text-xs font-medium border-b-2 transition -mb-px
                  ${tab === id
                    ? 'border-indigo-500 text-indigo-600 dark:text-indigo-400'
                    : 'border-transparent text-gray-500 hover:text-gray-700 dark:hover:text-gray-300'}`}>
                {label}
              </button>
            ))}
          </div>

          <div className="p-3">
            {/* ── Themes tab ── */}
            {tab === 'themes' && (
              <div className="grid grid-cols-3 gap-2">
                {THEMES.map(t => (
                  <button key={t.id} onClick={() => applyTheme(t.id)}
                    className={`relative flex flex-col items-center gap-1.5 p-2 rounded-xl border-2 transition
                      ${theme === t.id && !hasCustom
                        ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-950/40'
                        : 'border-transparent hover:border-gray-200 dark:hover:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-800'}`}>
                    <div className={`w-full h-10 rounded-lg ${t.preview} overflow-hidden`}>
                      {t.id === 'stars' && (
                        <div className="w-full h-full flex items-center justify-center text-lg">🌠</div>
                      )}
                    </div>
                    <span className="text-xs text-gray-600 dark:text-gray-400 text-center leading-tight">{t.label}</span>
                    {theme === t.id && !hasCustom && (
                      <span className="absolute top-1 right-1 w-3 h-3 bg-indigo-500 rounded-full" />
                    )}
                  </button>
                ))}
              </div>
            )}

            {/* ── Custom tab ── */}
            {tab === 'custom' && (
              <div className="space-y-3">
                <p className="text-xs text-gray-500 dark:text-gray-400">Upload your own photo or video (max 20 MB)</p>

                <div className="grid grid-cols-2 gap-2">
                  <button onClick={() => fileRef.current?.click()}
                    className="flex flex-col items-center gap-2 p-4 rounded-xl border-2 border-dashed border-gray-200 dark:border-gray-700 hover:border-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/30 transition">
                    <Image className="w-6 h-6 text-indigo-500" />
                    <span className="text-xs text-gray-600 dark:text-gray-400 font-medium">Photo</span>
                  </button>
                  <button onClick={() => fileRef.current?.click()}
                    className="flex flex-col items-center gap-2 p-4 rounded-xl border-2 border-dashed border-gray-200 dark:border-gray-700 hover:border-purple-400 hover:bg-purple-50 dark:hover:bg-purple-950/30 transition">
                    <Video className="w-6 h-6 text-purple-500" />
                    <span className="text-xs text-gray-600 dark:text-gray-400 font-medium">Video</span>
                  </button>
                </div>

                <input ref={fileRef} type="file" accept="image/*,video/*" className="hidden" onChange={handleFile} />

                {hasCustom && (
                  <div className="flex items-center justify-between p-2.5 bg-green-50 dark:bg-green-950/30 rounded-xl border border-green-200 dark:border-green-800">
                    <div className="flex items-center gap-2">
                      <span className="text-green-500 text-sm">{config.isVideo ? '🎬' : '🖼️'}</span>
                      <span className="text-xs text-green-700 dark:text-green-400 font-medium">
                        Custom {config.isVideo ? 'video' : 'photo'} active
                      </span>
                    </div>
                    <button onClick={clearCustom} className="p-1 hover:text-red-500 text-gray-400 transition">
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}

                <div className="p-3 bg-amber-50 dark:bg-amber-950/30 rounded-xl">
                  <p className="text-xs text-amber-700 dark:text-amber-400">
                    💡 Tip: Use the <strong>Adjust</strong> tab to set opacity & blur so messages stay readable.
                  </p>
                </div>
              </div>
            )}

            {/* ── Adjust tab ── */}
            {tab === 'adjust' && (
              <div className="space-y-4">
                <div>
                  <div className="flex justify-between mb-1.5">
                    <label className="text-xs font-medium text-gray-600 dark:text-gray-400">Opacity</label>
                    <span className="text-xs text-gray-400">{Math.round(opacity * 100)}%</span>
                  </div>
                  <input type="range" min="0.1" max="1" step="0.05"
                    value={opacity}
                    onChange={e => updateSlider('opacity', parseFloat(e.target.value))}
                    className="w-full accent-indigo-500" />
                  <div className="flex justify-between text-xs text-gray-300 dark:text-gray-600 mt-0.5">
                    <span>Subtle</span><span>Full</span>
                  </div>
                </div>

                <div>
                  <div className="flex justify-between mb-1.5">
                    <label className="text-xs font-medium text-gray-600 dark:text-gray-400">Blur</label>
                    <span className="text-xs text-gray-400">{blur}px</span>
                  </div>
                  <input type="range" min="0" max="20" step="1"
                    value={blur}
                    onChange={e => updateSlider('blur', parseInt(e.target.value))}
                    className="w-full accent-indigo-500" />
                  <div className="flex justify-between text-xs text-gray-300 dark:text-gray-600 mt-0.5">
                    <span>Sharp</span><span>Blurred</span>
                  </div>
                </div>

                <div className="p-3 bg-gray-50 dark:bg-gray-800 rounded-xl">
                  <p className="text-xs font-medium text-gray-600 dark:text-gray-400 mb-1">Current</p>
                  <p className="text-xs text-gray-500 dark:text-gray-500">
                    {hasCustom ? `Custom ${config.isVideo ? 'video' : 'photo'}` : activeTheme.label}
                    {' · '}{Math.round(opacity * 100)}% opacity
                    {blur > 0 ? ` · ${blur}px blur` : ''}
                  </p>
                </div>

                {(theme !== 'default' || hasCustom) && (
                  <button onClick={clearCustom}
                    className="w-full py-2 text-xs text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30 rounded-xl transition">
                    Reset to default
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
