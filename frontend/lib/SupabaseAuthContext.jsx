'use client'
import { createContext, useContext, useEffect, useState } from 'react'
import { supabase } from './supabase'

const AuthContext = createContext({})

export function SupabaseAuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    // Get initial session — Supabase persists this in localStorage automatically
    supabase.auth.getSession().then(({ data, error }) => {
      if (error) console.warn('[Auth] Could not restore session:', error.message)
      setUser(data?.session?.user ?? null)
      setLoading(false)
    }).catch((err) => {
      console.warn('[Auth] Session fetch failed (Supabase unreachable):', err.message)
      setLoading(false)
    })

    // Listen for auth changes (login, logout, token refresh)
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      setUser(session?.user ?? null)
      if (event === 'SIGNED_OUT') setUser(null)
    })

    return () => subscription.unsubscribe()
  }, [])

  const signOut = async () => {
    await supabase.auth.signOut()
    setUser(null)
    // Clear chat sessions on logout
    if (typeof window !== 'undefined') {
      localStorage.removeItem('kiro_sessions')
    }
  }

  return (
    <AuthContext.Provider value={{ user, loading, signOut }}>
      {children}
    </AuthContext.Provider>
  )
}

export const useSupabaseAuth = () => useContext(AuthContext)
