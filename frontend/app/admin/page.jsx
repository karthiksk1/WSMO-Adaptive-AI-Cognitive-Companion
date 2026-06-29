'use client'
import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { useSupabaseAuth } from '../../lib/SupabaseAuthContext'
import { getAccessToken } from '../../lib/supabase'
import {
  LineChart, Line, BarChart, Bar, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend
} from 'recharts'
import { Activity, Database, MessageSquare, Target, Zap, RefreshCw } from 'lucide-react'

const BACKEND = process.env.NEXT_PUBLIC_BACKEND_URL || 'http://localhost:8081'
const ADMIN_EMAIL = process.env.NEXT_PUBLIC_ADMIN_EMAIL || ''

async function fetchAdmin(path) {
  const token = await getAccessToken()
  const res = await fetch(`${BACKEND}${path}`, {
    headers: { Authorization: `Bearer ${token}` }
  })
  return res.json()
}

function StatCard({ icon: Icon, label, value, color }) {
  return (
    <div className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-200 dark:border-gray-800 p-5">
      <div className="flex items-center justify-between mb-3">
        <span className="text-sm text-gray-500 dark:text-gray-400">{label}</span>
        <div className={`p-2 rounded-lg ${color}`}>
          <Icon className="w-4 h-4 text-white" />
        </div>
      </div>
      <p className="text-2xl font-bold text-gray-900 dark:text-white">{value ?? '—'}</p>
    </div>
  )
}

const COLORS = ['#6366f1', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#06b6d4']

export default function AdminDashboard() {
  const { user, loading } = useSupabaseAuth()
  const router = useRouter()
  const [stats, setStats] = useState(null)
  const [usage, setUsage] = useState(null)
  const [cacheStats, setCacheStats] = useState(null)
  const [refreshing, setRefreshing] = useState(false)

  useEffect(() => {
    if (!loading && !user) router.push('/login')
    // Block non-admin users
    if (!loading && user && ADMIN_EMAIL && user.email !== ADMIN_EMAIL) {
      router.push('/')
    }
  }, [user, loading, router])

  const load = async () => {
    setRefreshing(true)
    try {
      const [s, u, c] = await Promise.all([
        fetchAdmin('/admin/stats'),
        fetchAdmin('/usage'),
        fetchAdmin('/admin/cache-stats'),
      ])
      setStats(s)
      setUsage(u)
      setCacheStats(c)
    } catch (e) {
      console.error(e)
    }
    setRefreshing(false)
  }

  useEffect(() => { if (user) load() }, [user])

  if (loading || !user) return null

  // Build chart data from stats
  const pieData = stats ? [
    { name: 'Sessions', value: stats.total_sessions || 0 },
    { name: 'RAG Chunks', value: stats.rag_chunks || 0 },
    { name: 'Lessons', value: stats.lessons || 0 },
    { name: 'Goals', value: stats.goals || 0 },
  ] : []

  const usageData = usage ? [
    { name: 'Today', tokens: usage.today || 0 },
    { name: 'Total', tokens: usage.total || 0 },
  ] : []

  return (
    <div className="min-h-screen bg-[#f5f0e8] dark:bg-gray-950 p-6">
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Admin Dashboard</h1>
            <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">WSMO AI — Governance & Analytics</p>
          </div>
          <div className="flex items-center gap-3">
            <button onClick={() => router.push('/')}
              className="px-4 py-2 text-sm text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white transition">
              ← Back to Chat
            </button>
            <button onClick={load} disabled={refreshing}
              className="flex items-center gap-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium rounded-lg transition disabled:opacity-50">
              <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
              Refresh
            </button>
          </div>
        </div>

        {/* Stat cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          <StatCard icon={MessageSquare} label="Total Sessions" value={stats?.total_sessions} color="bg-indigo-500" />
          <StatCard icon={Database} label="RAG Chunks" value={stats?.rag_chunks} color="bg-green-500" />
          <StatCard icon={Activity} label="Lessons Learned" value={stats?.lessons} color="bg-purple-500" />
          <StatCard icon={Target} label="Goals Tracked" value={stats?.goals} color="bg-orange-500" />
        </div>

        {/* Token usage + Cache */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mb-8">
          <div className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-200 dark:border-gray-800 p-5">
            <div className="flex items-center gap-2 mb-4">
              <Zap className="w-4 h-4 text-yellow-500" />
              <h3 className="font-semibold text-gray-900 dark:text-white text-sm">Token Usage</h3>
            </div>
            <div className="space-y-3">
              <div className="flex justify-between text-sm">
                <span className="text-gray-500">Today</span>
                <span className="font-medium text-gray-900 dark:text-white">{usage?.today?.toLocaleString() ?? '—'}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-gray-500">All time</span>
                <span className="font-medium text-gray-900 dark:text-white">{usage?.total?.toLocaleString() ?? '—'}</span>
              </div>
              <div className="w-full bg-gray-100 dark:bg-gray-800 rounded-full h-2 mt-2">
                <div className="bg-yellow-400 h-2 rounded-full"
                  style={{ width: `${Math.min(((usage?.today || 0) / 100000) * 100, 100)}%` }} />
              </div>
              <p className="text-xs text-gray-400">{usage?.today || 0} / 100,000 daily limit</p>
            </div>
          </div>

          <div className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-200 dark:border-gray-800 p-5">
            <h3 className="font-semibold text-gray-900 dark:text-white text-sm mb-4">Response Cache</h3>
            <div className="space-y-3">
              <div className="flex justify-between text-sm">
                <span className="text-gray-500">Cached entries</span>
                <span className="font-medium text-gray-900 dark:text-white">{cacheStats?.valid_entries ?? '—'}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-gray-500">TTL</span>
                <span className="font-medium text-gray-900 dark:text-white">{cacheStats?.ttl_seconds ? `${cacheStats.ttl_seconds / 60}min` : '—'}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-gray-500">Total stored</span>
                <span className="font-medium text-gray-900 dark:text-white">{cacheStats?.total_entries ?? '—'}</span>
              </div>
            </div>
          </div>

          <div className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-200 dark:border-gray-800 p-5">
            <h3 className="font-semibold text-gray-900 dark:text-white text-sm mb-4">Quick Actions</h3>
            <div className="space-y-2">
              <button onClick={() => fetchAdmin('/admin/run-decay').then(load)}
                className="w-full text-left px-3 py-2 rounded-lg text-sm text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-800 transition">
                🧠 Run memory decay
              </button>
              <button onClick={() => fetchAdmin('/admin/clear-cache').then(load)}
                className="w-full text-left px-3 py-2 rounded-lg text-sm text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-800 transition">
                🗑️ Clear response cache
              </button>
            </div>
          </div>
        </div>

        {/* Charts */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Memory distribution pie */}
          <div className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-200 dark:border-gray-800 p-5">
            <h3 className="font-semibold text-gray-900 dark:text-white text-sm mb-4">Memory Distribution</h3>
            <ResponsiveContainer width="100%" height={220}>
              <PieChart>
                <Pie data={pieData} cx="50%" cy="50%" outerRadius={80} dataKey="value" label={({ name, value }) => `${name}: ${value}`}>
                  {pieData.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>

          {/* Token usage bar */}
          <div className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-200 dark:border-gray-800 p-5">
            <h3 className="font-semibold text-gray-900 dark:text-white text-sm mb-4">Token Usage</h3>
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={usageData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip />
                <Bar dataKey="tokens" fill="#6366f1" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  )
}
