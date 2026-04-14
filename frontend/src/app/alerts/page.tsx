'use client'
import { useEffect, useState } from 'react'
import { Bell, Filter, RefreshCw, CheckCircle, XCircle, Clock } from 'lucide-react'
import Sidebar from '@/components/dashboard/Sidebar'
import SeverityBadge from '@/components/dashboard/SeverityBadge'
import { listAlerts, updateAlert } from '@/lib/api'
import { Alert, AlertStatus, Severity } from '@/types'
import { formatRelativeTime, formatTimestamp, truncate } from '@/lib/utils'
import { useAuthStore } from '@/store/auth'
import { useRouter } from 'next/navigation'

const STATUS_STYLES: Record<AlertStatus, string> = {
  open: 'text-accent-red border-accent-red/30 bg-accent-red/10',
  investigating: 'text-accent-yellow border-accent-yellow/30 bg-accent-yellow/10',
  resolved: 'text-accent-green border-accent-green/30 bg-accent-green/10',
  false_positive: 'text-text-muted border-border-primary bg-bg-secondary',
}

export default function AlertsPage() {
  const { isAuthenticated, loadFromStorage } = useAuthStore()
  const router = useRouter()
  const [alerts, setAlerts] = useState<Alert[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [selected, setSelected] = useState<Alert | null>(null)
  const [filters, setFilters] = useState({ status: 'open', severity: '' })
  const [page, setPage] = useState(1)

  useEffect(() => { loadFromStorage() }, [loadFromStorage])
  useEffect(() => { if (!isAuthenticated) router.replace('/login') }, [isAuthenticated, router])

  useEffect(() => { fetchAlerts() }, [filters, page])

  async function fetchAlerts() {
    setLoading(true)
    try {
      const params: Record<string, unknown> = { page, page_size: 25 }
      if (filters.status) params.status = filters.status
      if (filters.severity) params.severity = filters.severity
      const res = await listAlerts(params)
      setAlerts(res.data.alerts || [])
      setTotal(res.data.total || 0)
    } catch {} finally { setLoading(false) }
  }

  async function handleStatusChange(alertId: string, status: string) {
    try {
      await updateAlert(alertId, { status })
      setAlerts(prev => prev.map(a => a.id === alertId ? { ...a, status: status as AlertStatus } : a))
      if (selected?.id === alertId) setSelected(prev => prev ? { ...prev, status: status as AlertStatus } : null)
    } catch {}
  }

  return (
    <div className="flex h-screen overflow-hidden bg-bg-primary">
      <Sidebar alertCount={alerts.filter(a => a.status === 'open').length} />

      <main className="flex-1 overflow-hidden ml-16 lg:ml-56 flex flex-col">
        {/* Header */}
        <div className="px-6 py-4 border-b border-border-primary flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2">
            <Bell className="w-5 h-5 text-accent-yellow" />
            <h1 className="font-display text-xl font-bold">Alerts</h1>
            <span className="text-sm text-text-muted">({total} total)</span>
          </div>
          <button onClick={fetchAlerts} className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg bg-bg-secondary border border-border-primary text-text-secondary hover:text-text-primary transition-colors">
            <RefreshCw className="w-3.5 h-3.5" />
            Refresh
          </button>
        </div>

        {/* Filters */}
        <div className="px-6 py-3 border-b border-border-primary flex items-center gap-3 shrink-0 flex-wrap">
          <Filter className="w-4 h-4 text-text-muted" />
          <div className="flex gap-1">
            {['', 'open', 'investigating', 'resolved', 'false_positive'].map(s => (
              <button
                key={s}
                onClick={() => { setFilters(f => ({ ...f, status: s })); setPage(1) }}
                className={`text-xs px-2.5 py-1 rounded-lg capitalize transition-colors ${
                  filters.status === s
                    ? 'bg-accent-cyan/10 text-accent-cyan border border-accent-cyan/30'
                    : 'text-text-muted hover:text-text-secondary border border-transparent'
                }`}
              >
                {s || 'All'}
              </button>
            ))}
          </div>
          <div className="w-px h-4 bg-border-primary" />
          <div className="flex gap-1">
            {['', 'critical', 'high', 'medium', 'low'].map(s => (
              <button
                key={s}
                onClick={() => { setFilters(f => ({ ...f, severity: s })); setPage(1) }}
                className={`text-xs px-2.5 py-1 rounded-lg capitalize transition-colors ${
                  filters.severity === s
                    ? 'bg-accent-cyan/10 text-accent-cyan border border-accent-cyan/30'
                    : 'text-text-muted hover:text-text-secondary border border-transparent'
                }`}
              >
                {s || 'All Severities'}
              </button>
            ))}
          </div>
        </div>

        {/* Split view */}
        <div className="flex-1 overflow-hidden flex">
          {/* Alert list */}
          <div className={`overflow-y-auto border-r border-border-primary ${selected ? 'w-1/2' : 'w-full'}`}>
            {loading ? (
              <div className="p-8 text-center text-text-muted">Loading alerts...</div>
            ) : alerts.length === 0 ? (
              <div className="p-8 text-center text-text-muted">
                <CheckCircle className="w-12 h-12 mx-auto mb-3 opacity-30 text-accent-green" />
                <p>No alerts found</p>
              </div>
            ) : (
              <div className="divide-y divide-border-primary">
                {alerts.map(alert => (
                  <div
                    key={alert.id}
                    onClick={() => setSelected(s => s?.id === alert.id ? null : alert)}
                    className={`px-5 py-4 cursor-pointer transition-colors ${
                      selected?.id === alert.id ? 'bg-accent-cyan/5 border-l-2 border-accent-cyan' : 'hover:bg-bg-hover border-l-2 border-transparent'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <SeverityBadge severity={alert.severity} />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-medium text-text-primary truncate">{alert.title}</span>
                        </div>
                        <p className="text-xs text-text-muted mt-0.5 truncate">{alert.description}</p>
                        <div className="flex items-center gap-3 mt-2 flex-wrap">
                          <span className={`text-[10px] font-mono px-1.5 py-0.5 rounded border capitalize ${STATUS_STYLES[alert.status]}`}>
                            {alert.status.replace('_', ' ')}
                          </span>
                          {alert.rule_name && <span className="text-xs text-text-muted">{alert.rule_name}</span>}
                          {alert.mitre_technique && (
                            <span className="text-[10px] font-mono text-accent-purple border border-accent-purple/30 rounded px-1">{alert.mitre_technique}</span>
                          )}
                          {alert.source_ips?.[0] && (
                            <span className="text-xs font-mono text-accent-cyan">{alert.source_ips[0]}</span>
                          )}
                          <span className="text-xs text-text-muted ml-auto">{formatRelativeTime(alert.created_at)}</span>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Alert detail */}
          {selected && (
            <div className="w-1/2 overflow-y-auto p-6 animate-fade-in">
              <div className="flex items-start justify-between mb-4">
                <SeverityBadge severity={selected.severity} size="md" />
                <button onClick={() => setSelected(null)} className="text-text-muted hover:text-text-primary">✕</button>
              </div>

              <h2 className="font-display text-lg font-bold text-text-primary mb-2">{selected.title}</h2>
              <p className="text-sm text-text-secondary mb-4">{selected.description}</p>

              <div className="space-y-3">
                {/* Status actions */}
                <div className="p-3 rounded-lg bg-bg-secondary border border-border-primary">
                  <p className="text-xs text-text-muted mb-2 uppercase tracking-wider">Update Status</p>
                  <div className="flex gap-2 flex-wrap">
                    {[
                      { s: 'investigating', icon: Clock, label: 'Investigate' },
                      { s: 'resolved', icon: CheckCircle, label: 'Resolve' },
                      { s: 'false_positive', icon: XCircle, label: 'False Positive' },
                    ].map(({ s, icon: Icon, label }) => (
                      <button
                        key={s}
                        onClick={() => handleStatusChange(selected.id, s)}
                        className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg border border-border-primary text-text-secondary hover:text-text-primary hover:bg-bg-hover transition-colors"
                      >
                        <Icon className="w-3.5 h-3.5" />
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Details */}
                <div className="grid grid-cols-2 gap-2 text-xs">
                  {[
                    { label: 'Rule', value: selected.rule_name || '—' },
                    { label: 'MITRE', value: selected.mitre_technique || '—' },
                    { label: 'Event Count', value: selected.event_count },
                    { label: 'Created', value: formatTimestamp(selected.created_at) },
                  ].map(({ label, value }) => (
                    <div key={label} className="p-2.5 rounded-lg bg-bg-secondary border border-border-primary">
                      <p className="text-text-muted uppercase tracking-wider text-[10px] mb-1">{label}</p>
                      <p className="text-text-primary font-medium truncate">{value}</p>
                    </div>
                  ))}
                </div>

                {selected.source_ips?.length > 0 && (
                  <div className="p-3 rounded-lg bg-bg-secondary border border-border-primary">
                    <p className="text-xs text-text-muted mb-2 uppercase tracking-wider">Source IPs</p>
                    <div className="flex gap-1 flex-wrap">
                      {selected.source_ips.map(ip => (
                        <span key={ip} className="font-mono text-xs text-accent-cyan border border-accent-cyan/20 rounded px-2 py-0.5">{ip}</span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  )
}
