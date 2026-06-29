'use client'
import { useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { useSupabaseAuth } from '../lib/SupabaseAuthContext'
import Chat from '../components/chat/Chat'
import ErrorBoundary from '../components/ErrorBoundary'

export default function Home() {
  const { user, loading } = useSupabaseAuth()
  const router = useRouter()

  useEffect(() => {
    if (!loading && !user) router.push('/login')
  }, [user, loading, router])

  if (loading) return (
    <div className="flex items-center justify-center h-screen bg-gray-50 dark:bg-gray-950">
      <div className="flex gap-1">
        {[0,1,2].map(i => (
          <div key={i} className="w-2 h-2 bg-indigo-500 rounded-full animate-bounce"
            style={{ animationDelay: `${i * 150}ms` }} />
        ))}
      </div>
    </div>
  )

  if (!user) return null
  return (
    <ErrorBoundary>
      <Chat />
    </ErrorBoundary>
  )
}
