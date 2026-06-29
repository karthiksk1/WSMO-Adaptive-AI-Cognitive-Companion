'use client'
import { useState } from 'react'
import { Copy, Check } from 'lucide-react'

// Parse simple flowchart TD syntax into nodes and edges
function parseFlowchart(code) {
  const lines = code.split('\n').map(l => l.trim()).filter(Boolean)
  const nodes = {}
  const edges = []

  for (const line of lines) {
    // Skip header line
    if (line.startsWith('flowchart') || line.startsWith('graph')) continue
    if (line.startsWith('subgraph') || line === 'end') continue

    // Match: A[Label] --> B[Label] or A --> B
    const edgeMatch = line.match(/^(\w+)(?:\[([^\]]+)\])?\s*--[>-]+\s*(\w+)(?:\[([^\]]+)\])?/)
    if (edgeMatch) {
      const [, fromId, fromLabel, toId, toLabel] = edgeMatch
      if (fromLabel) nodes[fromId] = fromLabel
      if (toLabel) nodes[toId] = toLabel
      if (!nodes[fromId]) nodes[fromId] = fromId
      if (!nodes[toId]) nodes[toId] = toId
      edges.push({ from: fromId, to: toId })
    }

    // Match standalone: A[Label]
    const nodeMatch = line.match(/^(\w+)\[([^\]]+)\]$/)
    if (nodeMatch) {
      nodes[nodeMatch[1]] = nodeMatch[2]
    }
  }

  return { nodes, edges }
}

// Build a linear chain order from edges
function buildOrder(nodes, edges) {
  const inDegree = {}
  const outMap = {}
  Object.keys(nodes).forEach(id => { inDegree[id] = 0; outMap[id] = [] })
  edges.forEach(({ from, to }) => {
    inDegree[to] = (inDegree[to] || 0) + 1
    outMap[from] = outMap[from] || []
    outMap[from].push(to)
  })

  // Topological sort
  const queue = Object.keys(nodes).filter(id => !inDegree[id])
  const order = []
  const visited = new Set()
  while (queue.length) {
    const node = queue.shift()
    if (visited.has(node)) continue
    visited.add(node)
    order.push(node)
    ;(outMap[node] || []).forEach(next => {
      inDegree[next]--
      if (inDegree[next] === 0) queue.push(next)
    })
  }
  // Add any remaining nodes
  Object.keys(nodes).forEach(id => { if (!visited.has(id)) order.push(id) })
  return order
}

const COLORS = [
  'bg-blue-100 dark:bg-blue-900/40 border-blue-300 dark:border-blue-700 text-blue-800 dark:text-blue-200',
  'bg-purple-100 dark:bg-purple-900/40 border-purple-300 dark:border-purple-700 text-purple-800 dark:text-purple-200',
  'bg-green-100 dark:bg-green-900/40 border-green-300 dark:border-green-700 text-green-800 dark:text-green-200',
  'bg-orange-100 dark:bg-orange-900/40 border-orange-300 dark:border-orange-700 text-orange-800 dark:text-orange-200',
  'bg-pink-100 dark:bg-pink-900/40 border-pink-300 dark:border-pink-700 text-pink-800 dark:text-pink-200',
  'bg-cyan-100 dark:bg-cyan-900/40 border-cyan-300 dark:border-cyan-700 text-cyan-800 dark:text-cyan-200',
  'bg-yellow-100 dark:bg-yellow-900/40 border-yellow-300 dark:border-yellow-700 text-yellow-800 dark:text-yellow-200',
  'bg-indigo-100 dark:bg-indigo-900/40 border-indigo-300 dark:border-indigo-700 text-indigo-800 dark:text-indigo-200',
]

export default function MermaidDiagram({ code }) {
  const [copied, setCopied] = useState(false)

  const handleCopy = () => {
    navigator.clipboard.writeText(code)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  let parsed
  try {
    parsed = parseFlowchart(code)
  } catch {
    return (
      <div className="my-4 p-3 bg-gray-50 dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700">
        <pre className="text-xs text-gray-500 overflow-x-auto">{code}</pre>
      </div>
    )
  }

  const { nodes, edges } = parsed
  const order = buildOrder(nodes, edges)

  if (order.length === 0) {
    return (
      <div className="my-4 p-3 bg-gray-50 dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700">
        <pre className="text-xs text-gray-500 overflow-x-auto">{code}</pre>
      </div>
    )
  }

  // Detect if it's a simple linear chain
  const isLinear = edges.length === order.length - 1

  return (
    <div className="my-4">
      <div className="flex items-center justify-between px-3 py-1.5 bg-gray-50 dark:bg-gray-800 border border-b-0 border-gray-200 dark:border-gray-700 rounded-t-xl">
        <span className="text-xs text-gray-400 font-medium">📊 Flowchart</span>
        <button onClick={handleCopy}
          className="flex items-center gap-1 px-2 py-1 rounded text-xs text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 transition">
          {copied ? <Check className="w-3 h-3 text-green-500" /> : <Copy className="w-3 h-3" />}
          {copied ? 'Copied' : 'Copy'}
        </button>
      </div>

      <div className="p-5 bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-b-xl overflow-x-auto">
        {isLinear ? (
          // Linear flow — horizontal pills with arrows
          <div className="flex flex-wrap items-center gap-1 justify-center">
            {order.map((id, i) => (
              <div key={id} className="flex items-center gap-1">
                <div className={`px-3 py-1.5 rounded-lg border text-xs font-medium whitespace-nowrap ${COLORS[i % COLORS.length]}`}>
                  {nodes[id]}
                </div>
                {i < order.length - 1 && (
                  <span className="text-gray-400 dark:text-gray-500 text-sm font-bold">→</span>
                )}
              </div>
            ))}
          </div>
        ) : (
          // Non-linear — vertical cards with arrows
          <div className="flex flex-col items-center gap-1 max-w-xs mx-auto">
            {order.map((id, i) => (
              <div key={id} className="flex flex-col items-center w-full">
                <div className={`w-full px-4 py-2.5 rounded-xl border text-xs font-medium text-center ${COLORS[i % COLORS.length]}`}>
                  {nodes[id]}
                </div>
                {i < order.length - 1 && (
                  <div className="text-gray-400 dark:text-gray-500 text-lg leading-none my-0.5">↓</div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
