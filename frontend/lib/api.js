import axios from 'axios'
import { getAccessToken } from './supabase'

const BACKEND_URL = process.env.NEXT_PUBLIC_BACKEND_URL || 'http://localhost:8081'

async function authHeaders() {
  const token = await getAccessToken()
  return token ? { Authorization: `Bearer ${token}` } : {}
}

export async function sendChat({ session_id, text, privacy_mode = false, learning_mode = false, learning_level = null, learning_domain = null, persona = null, document_text = null, detail_level = 'normal', custom_instructions = null, audio_b64 = null, language = 'English' }) {
  const headers = await authHeaders()
  const { data } = await axios.post(`${BACKEND_URL}/chat`, {
    session_id, text: text || null, images_b64: [],
    privacy_mode, learning_mode, learning_level, learning_domain,
    persona, document_text, detail_level, custom_instructions,
    audio_b64, language,
  }, { headers })
  return data
}

export async function getGoals() {
  const headers = await authHeaders()
  const { data } = await axios.get(`${BACKEND_URL}/goals`, { headers })
  return data
}

export async function ingestDocument(file) {
  const headers = await authHeaders()
  const form = new FormData()
  form.append('file', file)
  const { data } = await axios.post(`${BACKEND_URL}/documents/ingest`, form, { headers })
  return data  // includes full_text, chunks_stored, pages, filename
}

export async function sendFeedback({ turn_id, positive, topics = [] }) {
  const headers = await authHeaders()
  const { data } = await axios.post(`${BACKEND_URL}/feedback`, { turn_id, positive, topics }, { headers })
  return data
}

export async function getSessionHistory(session_id) {
  const headers = await authHeaders()
  const { data } = await axios.get(`${BACKEND_URL}/sessions/${session_id}/history`, { headers })
  return data
}

export async function checkHealth() {
  const { data } = await axios.get(`${BACKEND_URL}/health`)
  return data
}

export async function getCloudSessions() {
  const headers = await authHeaders()
  const { data } = await axios.get(`${BACKEND_URL}/cloud/sessions`, { headers })
  return data.sessions
}

export async function saveCloudSession(session_id, title) {
  const headers = await authHeaders()
  await axios.post(`${BACKEND_URL}/cloud/sessions`, { session_id, title }, { headers })
}

export async function deleteCloudSession(session_id) {
  const headers = await authHeaders()
  await axios.delete(`${BACKEND_URL}/cloud/sessions/${session_id}`, { headers })
}
