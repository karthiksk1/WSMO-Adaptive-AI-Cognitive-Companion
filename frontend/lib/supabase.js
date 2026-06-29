import { createClient } from '@supabase/supabase-js'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    // Suppress unhandled token-refresh errors when Supabase is unreachable
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: true,
  },
  global: {
    fetch: (...args) =>
      fetch(...args).catch((err) => {
        console.warn('[Supabase] Network error (project may be paused):', err.message)
        // Return a fake failed Response so Supabase handles it gracefully
        return new Response(JSON.stringify({ error: 'Failed to fetch' }), {
          status: 503,
          headers: { 'Content-Type': 'application/json' },
        })
      }),
  },
})

export async function getAccessToken() {
  try {
    const { data } = await supabase.auth.getSession()
    return data?.session?.access_token || null
  } catch {
    return null
  }
}

export async function getCurrentUser() {
  try {
    const { data } = await supabase.auth.getUser()
    return data?.user || null
  } catch {
    return null
  }
}
