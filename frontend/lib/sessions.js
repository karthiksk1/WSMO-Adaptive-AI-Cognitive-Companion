const KEY = 'kiro_sessions'

export function getSessions() {
  if (typeof window === 'undefined') return []
  try {
    return JSON.parse(localStorage.getItem(KEY) || '[]')
  } catch {
    return []
  }
}

export function saveSession(id, firstMessage) {
  const sessions = getSessions()
  const exists = sessions.find(s => s.id === id)
  if (!exists) {
    sessions.unshift({ id, title: firstMessage.slice(0, 40), createdAt: Date.now() })
    localStorage.setItem(KEY, JSON.stringify(sessions.slice(0, 50)))
  }
}

export function deleteSession(id) {
  const sessions = getSessions().filter(s => s.id !== id)
  localStorage.setItem(KEY, JSON.stringify(sessions))
}

export function updateSessionTitle(id, title) {
  const sessions = getSessions().map(s => s.id === id ? { ...s, title } : s)
  localStorage.setItem(KEY, JSON.stringify(sessions))
}

export function generateSessionId() {
  return crypto.randomUUID()
}

export function getLanguage() {
  if (typeof window === 'undefined') return 'English'
  return localStorage.getItem('kiro_language') || 'English'
}
