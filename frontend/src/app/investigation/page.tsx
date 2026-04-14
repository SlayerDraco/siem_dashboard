'use client'
import { useState } from 'react'
import { GitBranch, Search, Network, User, Server, ChevronRight, Clock } from 'lucide-react'
import Sidebar from '@/components/dashboard/Sidebar'
import SeverityBadge from '@/components/dashboard/SeverityBadge'
import { pivotInvestigation } from '@/lib/api'
import { LogEntry } from '@/types'
import { formatTimestamp, EVENT_TYPE_LABELS, SEVERITY_COLORS } from '@/lib/utils'
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts'
import { format } from 'date-fns'
import { useAuthStore } from '@/store/auth'
import { useRouter } from 'next/navigation'
import { useEffect } from 'react'

interface PivotResult {
  total: number
  events: LogEntry[]
  summary: {
    event_types: Record<string, number>
    related_ips: string[]
    related_users: string[]
    timeline: Array<{ time: string; count: number }>
  }
}

export default function InvestigationPage() {
  const { isAuthenticated, loadFromStorage } = useAuthStore()
  const router = useRouter()
  const [pivotType, setPivotType] = useState<'ip' | 'username' | 'hostname'>('ip')
  const [pivotValue, setPivotValue] = useState('')
  const [hours, setHours] = useState(24)
  const [result, setResult] = useState<PivotResult | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [history, setHistory] = useState<Array<{ type: string; value: string }>>([])

  useEffect(() => { loadFromStorage() }, [loadFromStorage])
  useEffect(() => { if (!isAuthenticated) router.replace('/login') }, [isAuthenticated, router])

  async function handlePivot(type?: string, value?: string) {
    const t = type || pivotType
    const v = value || pivotValue
    if (!v.trim()) { setError('Enter a value to pivot on'); return }
    setError(''); setLoading(true)
    try {
      const params: Record<string, unknown> = { hours }
      params[t] = v
      const res = await pivotInvestigation(params)
      setResult(res.data)
      setHistory(prev => [{ type: t, value: v }, ...prev.filter(h => !(h.type === t && h.value === v))].slice(0, 10))
    } catch (e: any) {
      setError(e.response?.data?.detail || 'Investigation failed')
    } finally { setLoading(false) }
  }

  function handleHistoryClick(item: { type: string; value: string }) {
    setPivotType(item.type as any)
    setPivotValue(item.value)
    handlePivot(item.type, item.value)
  }

  const timelineData = result?.summary.timeline.map(t => ({
    time: (() => { try { return format(new Date(t.time), 'HH:mm') } catch { return t.time } })(),
    count: t.count,
  })) || []

  return (
    <div className="flex h-screen overflow-hidden bg-bg-primary">
      <Sidebar />
      <main className="flex-1 overflow-y-auto ml-16 lg:ml-56">
        <div className="px-6 py-4 border-b border-border-primary flex items-center gap-2">
          <GitBranch className="w-5 h-5 text-accent-cyan" />
          <h1 className="font-display text-xl font-bold">Investigation Workspace</h1>
        </div>

        <div className="p-6 space-y-6">
          {/* Search controls */}
          <div className="siem-card p-5">
            <h3 className="text-sm font-medium text-text-primary mb-4">Pivot Investigation</h3>
            <div className="flex gap-3 flex-wrap">
              <div className="flex rounded-lg border border-border-primary overflow-hidden">
                {[
                  { type: 'ip', icon: Network, label: 'IP Address' },
                  { type: 'username', icon: User, label: 'Username' },
                  { type: 'hostname', icon: Server, label: 'Hostname' },
                ].map(({ type, icon: Icon, label }) => (
                  <button
                    key={type}
                    onClick={() => setPivotType(type as any)}
                    className={`flex items-center gap-1.5 px-3 py-2 text-xs transition-colors ${
                      pivotType === type
                        ? 'bg-accent-cyan/10 text-accent-cyan'
                        : 'text-text-muted hover:text-text-secondary hover:bg-bg-hover'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    {label}
                  </button>
                ))}
              </div>
              <input
                type="text"
                value={pivotValue}
                onChange={e => setPivotValue(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && handlePivot()}
                placeholder={pivotType === 'ip' ? '192.168.1.1' : pivotType === 'username' ? 'root' : 'web-01'}
                className="flex-1 min-w-48 bg-bg-secondary border border-border-primary rounded-lg px-4 py-2 text-sm font-mono text-text-primary
                  focus:outline-none focus:border-accent-cyan/50 placeholder:text-text-muted"
              />
              <select
                value={hours}
                onChange={e => setHours(Number(e.target.value))}
                className="bg-bg-secondary border border-border-primary rounded-lg px-3 py-2 text-sm text-text-secondary focus:outline-none focus:border-accent-cyan/50"
              >
                <option value={1}>Last 1h</option>
                <option value={6}>Last 6h</option>
                <option value={24}>Last 24h</option>
                <option value={72}>Last 3d</option>
              </select>
              <button
                onClick={() => handlePivot()}
                disabled={loading}
                className="flex items-center gap-2 px-4 py-2 rounded-lg bg-accent-cyan/10 border border-accent-cyan/30 text-accent-cyan text-sm
                  hover:bg-accent-cyan/20 transition-colors disabled:opacity-50"
              >
                <Search className="w-4 h-4" />
                {loading ? 'Investigating...' : 'Investigate'}
              </button>
            </div>
            {error && <p className="text-xs text-accent-red mt-2">{error}</p>}
          </div>

          {/* Investigation history */}
          {history.length > 0 && (
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs text-text-muted">Recent:</span>
              {history.map((h, i) => (
                <button
                  key={i}
                  onClick={() => handleHistoryClick(h)}
                  className="flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-full border border-border-primary text-text-secondary hover:text-accent-cyan hover:border-accent-cyan/30 transition-colors font-mono"
                >
                  {h.type === 'ip' ? <Network className="w-3 h-3" /> : h.type === 'username' ? <User className="w-3 h-3" /> : <Server className="w-3 h-3" />}
                  {h.value}
                </button>
              ))}
            </div>
          )}

          {/* Results */}
          {result && (
            <div className="space-y-4 animate-fade-in">
              {/* Summary */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="siem-card p-4">
                  <p className="text-xs text-text-muted mb-1">Total Events</p>
                  <p className="text-2xl font-display font-bold text-accent-cyan">{result.total}</p>
                </div>
                <div className="siem-card p-4">
                  <p className="text-xs text-text-muted mb-1">Event Types</p>
                  <p className="text-2xl font-display font-bold text-text-primary">{Object.keys(result.summary.event_types).length}</p>
                </div>
                <div className="siem-card p-4">
                  <p className="text-xs text-text-muted mb-1">Related IPs</p>
                  <p className="text-2xl font-display font-bold text-accent-orange">{result.summary.related_ips.length}</p>
                </div>
                <div className="siem-card p-4">
                  <p className="text-xs text-text-muted mb-1">Related Users</p>
                  <p className="text-2xl font-display font-bold text-accent-yellow">{result.summary.related_users.length}</p>
                </div>
              </div>

              {/* Timeline + Event types */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                <div className="lg:col-span-2 siem-card p-4">
                  <h3 className="text-sm font-medium text-text-primary mb-3 flex items-center gap-2">
                    <Clock className="w-4 h-4 text-accent-cyan" /> Activity Timeline
                  </h3>
                  <ResponsiveContainer width="100%" height={140}>
                    <AreaChart data={timelineData} margin={{ top: 5, right: 5, left: -20, bottom: 0 }}>
                      <defs>
                        <linearGradient id="gradCyan" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#00d4ff" stopOpacity={0.3} />
                          <stop offset="95%" stopColor="#00d4ff" stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="#1e2d3d" />
                      <XAxis dataKey="time" tick={{ fill: '#4a5568', fontSize: 10, fontFamily: 'JetBrains Mono' }} tickLine={false} axisLine={{ stroke: '#1e2d3d' }} />
                      <YAxis tick={{ fill: '#4a5568', fontSize: 10 }} tickLine={false} axisLine={false} />
                      <Tooltip contentStyle={{ background: '#0d1421', border: '1px solid #1e2d3d', borderRadius: 6, fontSize: 12 }} />
                      <Area type="monotone" dataKey="count" stroke="#00d4ff" strokeWidth={2} fill="url(#gradCyan)" />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>

                <div className="siem-card p-4">
                  <h3 className="text-sm font-medium text-text-primary mb-3">Event Breakdown</h3>
                  <div className="space-y-2">
                    {Object.entries(result.summary.event_types)
                      .sort((a, b) => b[1] - a[1])
                      .map(([type, count]) => (
                        <div key={type} className="flex items-center gap-2">
                          <div className="flex-1 min-w-0">
                            <div className="flex justify-between text-xs mb-1">
                              <span className="text-text-secondary truncate">{EVENT_TYPE_LABELS[type] || type}</span>
                              <span className="text-text-primary font-bold">{count}</span>
                            </div>
                            <div className="h-1 bg-bg-hover rounded-full overflow-hidden">
                              <div
                                className="h-full rounded-full"
                                style={{
                                  width: `${(count / result.total) * 100}%`,
                                  background: '#00d4ff',
                                }}
                              />
                            </div>
                          </div>
                        </div>
                      ))}
                  </div>
                </div>
              </div>

              {/* Related entities */}
              {(result.summary.related_ips.length > 0 || result.summary.related_users.length > 0) && (
                <div className="grid grid-cols-2 gap-4">
                  <div className="siem-card p-4">
                    <h3 className="text-sm font-medium text-text-primary mb-3 flex items-center gap-2">
                      <Network className="w-4 h-4 text-accent-cyan" /> Related IPs
                    </h3>
                    <div className="flex flex-wrap gap-2">
                      {result.summary.related_ips.map(ip => (
                        <button
                          key={ip}
                          onClick={() => { setPivotType('ip'); setPivotValue(ip); handlePivot('ip', ip) }}
                          className="flex items-center gap-1 font-mono text-xs text-accent-cyan border border-accent-cyan/20 rounded-full px-2.5 py-1 hover:bg-accent-cyan/10 transition-colors"
                        >
                          {ip} <ChevronRight className="w-3 h-3" />
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="siem-card p-4">
                    <h3 className="text-sm font-medium text-text-primary mb-3 flex items-center gap-2">
                      <User className="w-4 h-4 text-accent-yellow" /> Related Users
                    </h3>
                    <div className="flex flex-wrap gap-2">
                      {result.summary.related_users.map(u => (
                        <button
                          key={u}
                          onClick={() => { setPivotType('username'); setPivotValue(u); handlePivot('username', u) }}
                          className="flex items-center gap-1 font-mono text-xs text-accent-yellow border border-accent-yellow/20 rounded-full px-2.5 py-1 hover:bg-accent-yellow/10 transition-colors"
                        >
                          {u} <ChevronRight className="w-3 h-3" />
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* Event list */}
              <div className="siem-card overflow-hidden">
                <div className="px-4 py-3 border-b border-border-primary">
                  <h3 className="text-sm font-medium">Events ({result.events.length})</h3>
                </div>
                <div className="overflow-x-auto">
                  <table className="siem-table">
                    <thead><tr><th>Timestamp</th><th>Severity</th><th>Type</th><th>Source IP</th><th>Message</th></tr></thead>
                    <tbody>
                      {result.events.map((evt, i) => (
                        <tr key={evt.id || i}>
                          <td className="font-mono text-xs text-text-muted whitespace-nowrap">{formatTimestamp(evt.timestamp)}</td>
                          <td><SeverityBadge severity={evt.severity} /></td>
                          <td className="text-xs text-text-secondary whitespace-nowrap">{EVENT_TYPE_LABELS[evt.event_type] || evt.event_type}</td>
                          <td className="font-mono text-xs text-accent-cyan whitespace-nowrap">{evt.source_ip || '—'}</td>
                          <td className="text-xs text-text-secondary max-w-xs truncate">{evt.message}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  )
}
