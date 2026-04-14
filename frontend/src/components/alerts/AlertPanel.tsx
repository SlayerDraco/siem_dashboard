'use client'
import { useEffect, useState } from 'react'
import { Bell, ExternalLink, X, CheckCircle, AlertTriangle } from 'lucide-react'
import Link from 'next/link'
import { Alert } from '@/types'
import { listAlerts, updateAlert } from '@/lib/api'
import { createEventSocket } from '@/lib/api'
import { formatRelativeTime, truncate } from '@/lib/utils'
import SeverityBadge from '@/components/dashboard/SeverityBadge'

const SEVERITY_ORDER = { critical: 0, high: 1, medium: 2, low: 3, info: 4 }

export default function AlertPanel() {
  const [alerts, setAlerts] = useState<Alert[]>([])
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState<string>('all')

  useEffect(() => {
    fetchAlerts()

    // Real-time alerts via WebSocket
    let ws: WebSocket
    let retry: ReturnType<typeof setTimeout>
    function connectWs() {
      try {
        ws = createEventSocket()
        ws.onmessage = (e) => {
          try {
            const msg = JSON.parse(e.data)
            if (msg.type === 'alert' && msg.data) {
              setAlerts(prev => {
                const exists = prev.find(a => a.id === msg.data.id)
                if (exists) return prev
                return [msg.data, ...prev].slice(0, 50)
              })
            }
          } catch {}
        }
        ws.onclose = () => { retry = setTimeout(connectWs, 3000) }
        ws.onerror = () => ws.close()
      } catch {
        retry = setTimeout(connectWs, 3000)
      }
    }
    connectWs()
    return () => { clearTimeout(retry); ws?.close() }
  }, [])

  async function fetchAlerts() {
    try {
      const res = await listAlerts({ status: 'open', page_size: 20 })
      setAlerts(res.data.alerts || [])
    } catch {} finally { setLoading(false) }
  }

  async function dismissAlert(id: string) {
    try {
      await updateAlert(id, { status: 'false_positive' })
      setAlerts(prev => prev.filter(a => a.id !== id))
    } catch {}
  }

  async function acknowledgeAlert(id: string) {
    try {
      await updateAlert(id, { status: 'investigating' })
      setAlerts(prev => prev.map(a => a.id === id ? { ...a, status: 'investigating' } : a))
    } catch {}
  }

  const filtered = alerts
    .filter(a => filter === 'all' || a.severity === filter)
    .sort((a, b) => (SEVERITY_ORDER[a.severity] ?? 9) - (SEVERITY_ORDER[b.severity] ?? 9))

  const criticalCount = alerts.filter(a => a.severity === 'critical').length
  const highCount = alerts.filter(a => a.severity === 'high').length

  return (
    <div className="siem-card flex flex-col h-full">
      <div className="flex items-center justify-between px-4 py-3 border-b border-border-primary shrink-0">
        <div className="flex items-center gap-2">
          <Bell className={`w-4 h-4 ${criticalCount > 0 ? 'text-accent-red' : 'text-accent-yellow'}`} />
          <span className="text-sm font-medium">Alert Panel</span>
          {criticalCount > 0 && (
            <span className="px-1.5 py-0.5 rounded-full bg-accent-red/20 text-accent-red text-xs font-bold border border-accent-red/30">
              {criticalCount} CRITICAL
            </span>
          )}
        </div>
        <Link href="/alerts" className="text-xs text-accent-cyan hover:underline flex items-center gap-1">
          View all <ExternalLink className="w-3 h-3" />
        </Link>
      </div>

      {/* Severity filter */}
      <div className="flex gap-1 px-3 py-2 border-b border-border-primary shrink-0">
        {['all', 'critical', 'high', 'medium'].map(s => (
          <button
            key={s}
            onClick={() => setFilter(s)}
            className={`text-xs px-2 py-1 rounded transition-colors capitalize ${
              filter === s
                ? 'bg-accent-cyan/10 text-accent-cyan border border-accent-cyan/30'
                : 'text-text-muted hover:text-text-secondary'
            }`}
          >
            {s === 'all' ? `All (${alerts.length})` : s}
          </button>
        ))}
      </div>

      <div className="flex-1 overflow-y-auto divide-y divide-border-primary">
        {loading ? (
          <div className="p-4 text-center text-text-muted text-sm">Loading alerts...</div>
        ) : filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-24 text-text-muted gap-2">
            <CheckCircle className="w-6 h-6 text-accent-green opacity-50" />
            <span className="text-sm">No open alerts</span>
          </div>
        ) : (
          filtered.map(alert => (
            <div key={alert.id} className="px-4 py-3 hover:bg-bg-hover transition-colors group">
              <div className="flex items-start justify-between gap-2">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <SeverityBadge severity={alert.severity} />
                    {alert.mitre_technique && (
                      <span className="text-[10px] font-mono text-accent-purple border border-accent-purple/30 rounded px-1">
                        {alert.mitre_technique}
                      </span>
                    )}
                  </div>
                  <p className="text-sm font-medium text-text-primary truncate">{alert.title}</p>
                  <p className="text-xs text-text-muted mt-0.5">{truncate(alert.description, 60)}</p>
                  <div className="flex items-center gap-3 mt-1.5">
                    {alert.source_ips?.[0] && (
                      <span className="text-xs font-mono text-accent-cyan">{alert.source_ips[0]}</span>
                    )}
                    <span className="text-xs text-text-muted">{formatRelativeTime(alert.created_at)}</span>
                    {alert.event_count > 1 && (
                      <span className="text-xs text-text-muted">{alert.event_count} events</span>
                    )}
                  </div>
                </div>
                <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity shrink-0">
                  <button
                    onClick={() => acknowledgeAlert(alert.id)}
                    className="p-1 rounded hover:bg-accent-cyan/10 text-text-muted hover:text-accent-cyan transition-colors"
                    title="Acknowledge"
                  >
                    <CheckCircle className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => dismissAlert(alert.id)}
                    className="p-1 rounded hover:bg-accent-red/10 text-text-muted hover:text-accent-red transition-colors"
                    title="Dismiss"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  )
}
