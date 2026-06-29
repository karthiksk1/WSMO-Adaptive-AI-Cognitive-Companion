'use client'
import { useState, useEffect } from 'react'
import { SlidersHorizontal, X, Save } from 'lucide-react'
import toast from 'react-hot-toast'

const KEY = 'kiro_custom_prompt'

export function getCustomPrompt() {
  if (typeof window === 'undefined') return ''
  return localStorage.getItem(KEY) || ''
}

export default function CustomPromptPanel({ icon = 'sliders' }) {
  const [open, setOpen] = useState(false)
  const [prompt, setPrompt] = useState('')

  useEffect(() => {
    setPrompt(getCustomPrompt())
  }, [])

  const save = () => {
    localStorage.setItem(KEY, prompt)
    toast.success('Custom instructions saved')
    setOpen(false)
  }

  const clear = () => {
    localStorage.removeItem(KEY)
    setPrompt('')
    toast.success('Custom instructions cleared')
  }

  return (
    <>
      <button onClick={() => setOpen(true)} title="Custom instructions"
        className="p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 text-gray-500 dark:text-gray-400 transition">
        <SlidersHorizontal className="w-4 h-4" />
      </button>

      {open && (
        <div className="fixed inset-0 bg-black/40 z-[200] flex items-center justify-center p-4">
          <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-2xl w-full max-w-lg border border-gray-200 dark:border-gray-700">
            <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100 dark:border-gray-800">
              <h2 className="font-semibold text-gray-900 dark:text-white text-sm">Custom Instructions</h2>
              <button onClick={() => setOpen(false)} className="p-1 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg">
                <X className="w-4 h-4 text-gray-500" />
              </button>
            </div>
            <div className="p-5 space-y-3">
              <p className="text-xs text-gray-500 dark:text-gray-400">
                These instructions are added to every conversation. Tell WSMO AI about yourself, your preferences, or how you want it to respond.
              </p>
              <textarea
                value={prompt}
                onChange={e => setPrompt(e.target.value)}
                placeholder="e.g. I'm a Python developer. Always show code examples. Keep responses concise."
                rows={6}
                className="w-full px-3 py-2.5 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-sm text-gray-900 dark:text-white placeholder-gray-400 outline-none focus:border-indigo-400 resize-none"
              />
              <div className="flex gap-2 justify-end">
                <button onClick={clear} className="px-3 py-1.5 text-xs text-gray-500 hover:text-red-500 transition">
                  Clear
                </button>
                <button onClick={save}
                  className="flex items-center gap-1.5 px-4 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-medium rounded-lg transition">
                  <Save className="w-3.5 h-3.5" />
                  Save
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
