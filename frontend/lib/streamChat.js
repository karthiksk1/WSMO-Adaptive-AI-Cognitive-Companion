import { getAccessToken } from './supabase'

const BACKEND_URL = process.env.NEXT_PUBLIC_BACKEND_URL || 'http://localhost:8081'

/**
 * Stream chat response using SSE.
 * Calls onToken(token) for each streamed token.
 * Calls onDone(turn_id) when complete.
 * Calls onError(msg) on failure.
 * Returns an AbortController — call controller.abort() to stop.
 */
export async function streamChat(body, { onToken, onDone, onError }) {
  const token = await getAccessToken()
  const controller = new AbortController()

  try {
    const response = await fetch(`${BACKEND_URL}/chat/stream`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`,
      },
      body: JSON.stringify(body),
      signal: controller.signal,
    })

    if (!response.ok) {
      const err = await response.json().catch(() => ({}))
      onError(err.detail || `HTTP ${response.status}`)
      return controller
    }

    const reader = response.body.getReader()
    const decoder = new TextDecoder()

    while (true) {
      const { done, value } = await reader.read()
      if (done) break

      const text = decoder.decode(value)
      const lines = text.split('\n').filter(l => l.startsWith('data: '))

      for (const line of lines) {
        try {
          const data = JSON.parse(line.slice(6))
          if (data.error) { onError(data.error); return controller }
          if (data.token) onToken(data.token)
          if (data.done) onDone(data.turn_id)
        } catch { /* skip malformed */ }
      }
    }
  } catch (err) {
    if (err.name !== 'AbortError') onError(err.message)
  }

  return controller
}
