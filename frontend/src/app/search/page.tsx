'use client'
import { useState, useEffect } from 'react'
import { Search, Save, Trash2, Play, Filter } from 'lucide-react'
import Sidebar from '@/components/dashboard/Sidebar'
import SeverityBadge from '@/components/dashboard/SeverityBadge'
import { queryLogs, getSavedSearches, saveSearch, deleteSavedSearch } from '@/lib/api'
import { LogEntry } from '@/types'
import { formatTimestamp, EVENT_TYPE_LABELS } from '@/lib/utils'
import { useAuthStore } from '@/store/auth'
import { useRouter } from 'next/navigation'

interface SavedSearchItem {
  id: string
  name: string
  description?: string
  query: Record<string, unknown>
  created_by: string
  created_at: string
}

export default function SearchPage() {
  const { isAuthenticated, loadFromStorage } = useAuthStore()
  const router = useRouter()
  const [logs, setLogs] = useState<LogEntry[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(false)
  const [savedSearches, setSavedSearches] = useState<SavedSearchItem[]>([])
  const [showSaveDialog, setShowSaveDialog] = useState(false)
  const [saveName, setSaveName] = useState('')

  // Filter state
  const [filters, setFilters] = useState({
    search: '', source_ip: '', username: '',
    event_type: '', severity: '', start: '', end: '',
  })
  const [page, setPage] = useState(1)

  useEffect(() => { loadFromStorage() }, [loadFromStorage])
  useEffect(() => { if (!isAuthenticated) router.replace('/login') }, [isAuthenticated, router])
  useEffect(() => { loadSavedSearches() }, [])

  async function loadSavedSearches() {
    try {
      const res = await getSavedSearches()
      setSavedSearches(res.data.searches || [])
    } catch {}
  }

  async function handleSearch(p = 1) {
    setLoading(true); setPage(p)
    try {
      const params: Record<string, unknown> = { page: p, page_size: 50 }
      Object.entries(filters).forEach(([k, v]) => { if (v) params[k] = v })
      const res = await queryLogs(params)
      setLogs(res.data.logs || [])
      setTotal(res.data.total || 0)
    } catch {} finally { setLoading(false) }
  }

  async function handleSaveSearch() {
    if (!saveName.trim()) return
    try {
      await saveSearch({ name: saveName, query: filters })
      setShowSaveDialog(false)
      setSaveName('')
      loadSavedSearches()
    } catch {}
  }

  async function handleDeleteSearch(id: string) {
    try {
      await deleteSavedSearch(id)
      setSavedSearches(prev => prev.filter(s => s.id !== id))
    } catch {}
  }

  function loadSavedSearch(s: SavedSearchItem) {
    setFilters(s.query as any)
  }

  const EVENT_TYPES = ['', 'auth_failure', 'auth_success', 'http_attack', 'http_request', 'firewall_block', 'network_scan', 'privilege_escalation']

  return (
    <div className="flex h-screen overflow-hidden bg-bg-primary">
      <Sidebar />
      <main className="flex-1 overflow-y-auto ml-16 lg:ml-56">
        <div className="px-6 py-4 border-b border-border-primary flex items-center gap-2">
          <Search className="w-5 h-5 text-accent-cyan" />
          <h1 className="font-display text-xl font-bold">Log Search</h1>
        </div>

        <div className="p-6 space-y-4">
          {/* Search form */}
          <div className="siem-card p-5 space-y-4">
            <div className="flex gap-3">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-muted" />
                <input
                  type="text"
                  value={filters.search}
                  onChange={e => setFilters(f => ({ ...f, search: e.target.value }))}
                  onKeyDown={e => e.key === 'Enter' && handleSearch()}
                  placeholder="Search log messages..."
                  className="w-full bg-bg-secondary border border-border-primary rounded-lg pl-9 pr-4 py-2.5 text-sm text-text-primary
                    focus:outline-none focus:border-accent-cyan/50 placeholder:text-text-muted"
                />
              </div>
              <button
                onClick={() => handleSearch()}
                className="flex items-center gap-2 px-4 py-2.5 rounded-lg bg-accent-cyan/10 border border-accent-cyan/30 text-accent-cyan text-sm
                  hover:bg-accent-cyan/20 transition-colors"
              >
                <Play className="w-4 h-4" />
                Search
              </button>
              <button
                onClick={() => setShowSaveDialog(true)}
                className="flex items-center gap-2 px-3 py-2.5 rounded-lg border border-border-primary text-text-secondary text-sm hover:text-text-primary transition-colors"
              >
                <Save className="w-4 h-4" />
                Save
              </button>
            </div>

            {/* Advanced filters */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              {[
                { key: 'source_ip', label: 'Source IP', placeholder: '192.168.1.1' },
                { key: 'username', label: 'Username', placeholder: 'root' },
              ].map(({ key, label, placeholder }) => (
                <div key={key}>
                  <label className="block text-xs text-text-muted mb-1">{label}</label>
                  <input
                    type="text"
                    value={(filters as any)[key]}
                    onChange={e => setFilters(f => ({ ...f, [key]: e.target.value }))}
                    placeholder={placeholder}
                    className="w-full bg-bg-secondary border border-border-primary rounded-lg px-3 py-2 text-xs font-mono text-text-primary
                      focus:outline-none focus:border-accent-cyan/50 placeholder:text-text-muted"
                  />
                </div>
              ))}

              <div>
                <label className="block text-xs text-text-muted mb-1">Event Type</label>
                <select
                  value={filters.event_type}
                  onChange={e => setFilters(f => ({ ...f, event_type: e.target.value }))}
                  className="w-full bg-bg-secondary border border-border-primary rounded-lg px-3 py-2 text-xs text-text-primary focus:outline-none focus:border-accent-cyan/50"
                >
                  {EVENT_TYPES.map(t => <option key={t} value={t}>{t ? EVENT_TYPE_LABELS[t] || t : 'All Types'}</option>)}
                </select>
              </div>

              <div>
                <label className="block text-xs text-text-muted mb-1">Severity</label>
                <select
                  value={filters.severity}
                  onChange={e => setFilters(f => ({ ...f, severity: e.target.value }))}
                  className="w-full bg-bg-secondary border border-border-primary rounded-lg px-3 py-2 text-xs text-text-primary focus:outline-none focus:border-accent-cyan/50"
                >
                  {['', 'critical', 'high', 'medium', 'low', 'info'].map(s => (
                    <option key={s} value={s}>{s ? s.charAt(0).toUpperCase() + s.slice(1) : 'All Severities'}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs text-text-muted mb-1">Start Time</label>
                <input
                  type="datetime-local"
                  value={filters.start}
                  onChange={e => setFilters(f => ({ ...f, start: e.target.value }))}
                  className="w-full bg-bg-secondary border border-border-primary rounded-lg px-3 py-2 text-xs text-text-primary focus:outline-none focus:border-accent-cyan/50"
                />
              </div>

              <div>
                <label className="block text-xs text-text-muted mb-1">End Time</label>
                <input
                  type="datetime-local"
                  value={filters.end}
                  onChange={e => setFilters(f => ({ ...f, end: e.target.value }))}
                  className="w-full bg-bg-secondary border border-border-primary rounded-lg px-3 py-2 text-xs text-text-primary focus:outline-none focus:border-accent-cyan/50"
                />
              </div>
            </div>
          </div>

          {/* Saved searches */}
          {savedSearches.length > 0 && (
            <div className="siem-card p-4">
              <h3 className="text-xs text-text-muted uppercase tracking-wider mb-3">Saved Searches</h3>
              <div className="flex gap-2 flex-wrap">
                {savedSearches.map(s => (
                  <div key={s.id} className="flex items-center gap-1 border border-border-primary rounded-lg px-2 py-1 group">
                    <button
                      onClick={() => loadSavedSearch(s)}
                      className="text-xs text-text-secondary hover:text-accent-cyan transition-colors"
                    >
                      {s.name}
                    </button>
                    <button
                      onClick={() => handleDeleteSearch(s.id)}
                      className="opacity-0 group-hover:opacity-100 p-0.5 hover:text-accent-red transition-all"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Save dialog */}
          {showSaveDialog && (
            <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
              <div className="siem-card p-6 w-80">
                <h3 className="font-medium text-text-primary mb-4">Save Search</h3>
                <input
                  type="text"
                  value={saveName}
                  onChange={e => setSaveName(e.target.value)}
                  placeholder="Search name..."
                  className="w-full bg-bg-secondary border border-border-primary rounded-lg px-3 py-2 text-sm text-text-primary focus:outline-none focus:border-accent-cyan/50 mb-4"
                  autoFocus
                />
                <div className="flex gap-2 justify-end">
                  <button onClick={() => setShowSaveDialog(false)} className="text-xs px-3 py-1.5 rounded border border-border-primary text-text-muted hover:text-text-primary">Cancel</button>
                  <button onClick={handleSaveSearch} className="text-xs px-3 py-1.5 rounded bg-accent-cyan/10 border border-accent-cyan/30 text-accent-cyan hover:bg-accent-cyan/20">Save</button>
                </div>
              </div>
            </div>
          )}

          {/* Results */}
          {logs.length > 0 || loading ? (
            <div className="siem-card overflow-hidden">
              <div className="px-4 py-3 border-b border-border-primary flex items-center justify-between">
                <span className="text-sm font-medium">Results ({total.toLocaleString()} total)</span>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => handleSearch(page - 1)}
                    disabled={page <= 1}
                    className="text-xs px-2 py-1 border border-border-primary rounded hover:bg-bg-hover disabled:opacity-30"
                  >‹ Prev</button>
                  <span className="text-xs text-text-muted">Page {page}</span>
                  <button
                    onClick={() => handleSearch(page + 1)}
                    disabled={logs.length < 50}
                    className="text-xs px-2 py-1 border border-border-primary rounded hover:bg-bg-hover disabled:opacity-30"
                  >Next ›</button>
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="siem-table">
                  <thead>
                    <tr>
                      <th>Timestamp</th>
                      <th>Severity</th>
                      <th>Type</th>
                      <th>Source IP</th>
                      <th>Username</th>
                      <th>Message</th>
                      <th>Tags</th>
                    </tr>
                  </thead>
                  <tbody>
                    {loading ? (
                      <tr><td colSpan={7} className="text-center py-8 text-text-muted">Searching...</td></tr>
                    ) : logs.map((log, i) => (
                      <tr key={log.id || i}>
                        <td className="font-mono text-xs text-text-muted whitespace-nowrap">{formatTimestamp(log.timestamp)}</td>
                        <td><SeverityBadge severity={log.severity} /></td>
                        <td className="text-xs text-text-secondary whitespace-nowrap">{EVENT_TYPE_LABELS[log.event_type] || log.event_type}</td>
                        <td className="font-mono text-xs text-accent-cyan whitespace-nowrap">{log.source_ip || '—'}</td>
                        <td className="font-mono text-xs text-text-secondary">{log.username || '—'}</td>
                        <td className="text-xs text-text-secondary max-w-xs truncate">
                          {log.message}
                          {log.is_anomaly && <span className="ml-1 text-accent-yellow text-[10px] border border-accent-yellow/30 rounded px-1">ANOMALY</span>}
                        </td>
                        <td>
                          <div className="flex gap-1 flex-wrap">
                            {log.tags?.slice(0, 2).map(t => (
                              <span key={t} className="text-[10px] bg-bg-hover text-text-muted rounded px-1">{t}</span>
                            ))}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : null}
        </div>
      </main>
    </div>
  )
}
