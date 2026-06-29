'use client'
import { useState, useRef, useEffect } from 'react'
import { Mic, MicOff, Loader } from 'lucide-react'
import toast from 'react-hot-toast'

export default function VoiceInput({ onTranscript, disabled }) {
  const [recording, setRecording] = useState(false)
  const [supported, setSupported] = useState(false)
  const recognitionRef = useRef(null)

  useEffect(() => {
    // Check browser support for Web Speech API
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition
    setSupported(!!SpeechRecognition)
  }, [])

  const start = () => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition
    if (!SpeechRecognition) {
      toast.error('Voice input not supported in this browser. Use Chrome.')
      return
    }

    const recognition = new SpeechRecognition()
    recognition.continuous = false
    recognition.interimResults = false
    recognition.lang = localStorage.getItem('kiro_language') === 'Kannada' ? 'kn-IN'
      : localStorage.getItem('kiro_language') === 'Hindi' ? 'hi-IN'
      : localStorage.getItem('kiro_language') === 'Tamil' ? 'ta-IN'
      : localStorage.getItem('kiro_language') === 'Telugu' ? 'te-IN'
      : localStorage.getItem('kiro_language') === 'Malayalam' ? 'ml-IN'
      : localStorage.getItem('kiro_language') === 'Bengali' ? 'bn-IN'
      : localStorage.getItem('kiro_language') === 'Marathi' ? 'mr-IN'
      : localStorage.getItem('kiro_language') === 'Gujarati' ? 'gu-IN'
      : localStorage.getItem('kiro_language') === 'Punjabi' ? 'pa-IN'
      : localStorage.getItem('kiro_language') === 'Spanish' ? 'es-ES'
      : localStorage.getItem('kiro_language') === 'French' ? 'fr-FR'
      : localStorage.getItem('kiro_language') === 'German' ? 'de-DE'
      : localStorage.getItem('kiro_language') === 'Japanese' ? 'ja-JP'
      : localStorage.getItem('kiro_language') === 'Chinese' ? 'zh-CN'
      : localStorage.getItem('kiro_language') === 'Korean' ? 'ko-KR'
      : localStorage.getItem('kiro_language') === 'Arabic' ? 'ar-SA'
      : 'en-US'

    recognition.onstart = () => setRecording(true)

    recognition.onresult = (event) => {
      const transcript = event.results[0][0].transcript
      if (transcript.trim()) {
        onTranscript(transcript.trim())
        toast.success(`🎤 "${transcript.trim().slice(0, 40)}${transcript.length > 40 ? '...' : ''}"`)
      }
    }

    recognition.onerror = (event) => {
      if (event.error === 'not-allowed') {
        toast.error('Microphone access denied. Allow mic in browser settings.')
      } else if (event.error === 'no-speech') {
        toast('No speech detected. Try again.', { icon: '🎤' })
      } else {
        toast.error(`Voice error: ${event.error}`)
      }
      setRecording(false)
    }

    recognition.onend = () => setRecording(false)

    recognitionRef.current = recognition
    recognition.start()
  }

  const stop = () => {
    recognitionRef.current?.stop()
    setRecording(false)
  }

  // Don't render if not supported
  if (!supported) return null

  return (
    <button
      type="button"
      onClick={recording ? stop : start}
      disabled={disabled}
      title={recording ? 'Stop recording (click to stop)' : 'Voice input (click to speak)'}
      className={`p-1.5 flex-shrink-0 mb-0.5 transition rounded-lg
        ${recording
          ? 'text-red-500 bg-red-50 dark:bg-red-950/30 animate-pulse ring-2 ring-red-300 dark:ring-red-800'
          : 'text-gray-400 hover:text-indigo-500 dark:hover:text-indigo-400 hover:bg-gray-100 dark:hover:bg-gray-700'}`}>
      {recording ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
    </button>
  )
}
