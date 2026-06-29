export function exportAsMarkdown(messages, sessionId) {
  const lines = [`# Chat Export\n`, `Session: ${sessionId}\n`, `Date: ${new Date().toLocaleString()}\n\n---\n`]
  messages.forEach(m => {
    const role = m.role === 'user' ? '**You**' : '**WSMO AI**'
    lines.push(`${role}\n\n${m.content}\n\n---\n`)
  })
  const blob = new Blob([lines.join('\n')], { type: 'text/markdown' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `kiro-chat-${sessionId.slice(0, 8)}.md`
  a.click()
  URL.revokeObjectURL(url)
}

export function exportAsText(messages, sessionId) {
  const lines = [`Chat Export — ${new Date().toLocaleString()}\n\n`]
  messages.forEach(m => {
    const role = m.role === 'user' ? 'You' : 'WSMO AI'
    lines.push(`${role}:\n${m.content}\n\n`)
  })
  const blob = new Blob([lines.join('')], { type: 'text/plain' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `kiro-chat-${sessionId.slice(0, 8)}.txt`
  a.click()
  URL.revokeObjectURL(url)
}
