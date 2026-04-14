'use client'
import { useEffect, useRef, useState } from 'react'
import { Radio, X } from 'lucide-react'
import { LogEntry } from '@/types'
import { createLogStreamSocket } from '@/lib/api'
import { formatRelativeTime, SEVERITY_BG, EVENT_TYPE_LABELS } from '@/lib/utils'
import SeverityBadge from '@/components/dashboard/SeverityBadge'

const MAX_EVENTS = 100

export default function LiveEventFeed() {
  const [events, setEvents] = useState<LogEntry[]>([])
  const [connected, setConnected] = useState(false)
  const [paused, setPaused] = useState(false)
  const pausedRef = useRef(false)
  const wsRef = useRef<WebSocket | null>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const autoScrollRef = useRef(true)

  useEffect(() => {
    let ws: WebSocket
    let retryTimeout: ReturnType<typeof setTimeout>

    function connect() {
      try {
        ws = createLogStreamSocket()
        wsRef.current = ws

        ws.onopen = () => setConnected(true)
        ws.onclose = () => {
          setConnected(false)
          retryTimeout = setTimeout(connect, 3000)
        }
        ws.onerror = () => ws.close()

        ws.onmessage = (e) => {
          try {
            const msg = JSON.parse(e.data)
            if (msg.type === 'log' && msg.data && !pausedRef.current) {
              setEvents(prev => [msg.data, ...prev].slice(0, MAX_EVENTS))
              if (autoScrollRef.current && containerRef.current) {
                containerRef.current.scrollTop = 0
              }
            }
          } catch {}
        }
      } catch {
        retryTimeout = setTimeout(connect, 3000)
      }
    }

    connect()
    return () => {
      clearTimeout(retryTimeout)
      ws?.close()
    }
  }, [])

  function togglePause() {
    setPaused(p => { pausedRef.current = !p; return !p })
  }

  return (
    <div className="siem-card flex flex-col h-full">
      <div className="flex items-center justify-between px-4 py-3 border-b border-border-primary shrink-0">
        <div className="flex items-center gap-2">
          <Radio className="w-4 h-4 text-accent-cyan" />
          <span className="text-sm font-medium text-text-primary">Live Event Stream</span>
          <span className={`status-dot ${connected ? 'live' : 'warning'}`} />
          <span className="text-xs text-text-muted">{connected ? 'LIVE' : 'connecting...'}</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs text-text-muted font-mono">{events.length} events</span>
          <button
            onClick={togglePause}
            className={`text-xs px-2 py-1 rounded border transition-colors ${
              paused
                ? 'border-accent-green/30 text-accent-green hover:bg-accent-green/10'
                : 'border-accent-yellow/30 text-accent-yellow hover:bg-accent-yellow/10'
            }`}
          >
            {paused ? '▶ Resume' : '⏸ Pause'}
          </button>
        </div>
      </div>

      <div
        ref={containerRef}
        className="flex-1 overflow-y-auto"
        onScroll={(e) => {
          const el = e.currentTarget
          autoScrollRef.current = el.scrollTop < 10
        }}
      >
        {events.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-32 text-text-muted gap-2">
            <Radio className="w-8 h-8 opacity-30" />
            <span className="text-sm">Waiting for events...</span>
          </div>
        ) : (
          <table className="siem-table w-full">
            <thead className="sticky top-0 bg-bg-card z-10">
              <tr>
                <th>Time</th>
                <th>Severity</th>
                <th>Type</th>
                <th>Source IP</th>
                <th>Message</th>
              </tr>
            </thead>
            <tbody>
              {events.map((evt, i) => (
                <tr key={evt.id || i} className="animate-fade-in">
                  <td className="font-mono text-xs text-text-muted whitespace-nowrap">
                    {formatRelativeTime(evt.ingested_at || evt.timestamp)}
                  </td>
                  <td><SeverityBadge severity={evt.severity} /></td>
                  <td className="text-xs text-text-secondary whitespace-nowrap">
                    {EVENT_TYPE_LABELS[evt.event_type] || evt.event_type}
                  </td>
                  <td className="font-mono text-xs text-accent-cyan whitespace-nowrap">
                    {evt.source_ip || '—'}
                  </td>
                  <td className="text-xs text-text-secondary max-w-xs truncate">
                    {evt.message}
                    {evt.is_anomaly && (
                      <span className="ml-2 text-accent-yellow text-[10px] border border-accent-yellow/30 rounded px-1">ANOMALY</span>
                    )}
                    {evt.threat_intel?.is_malicious && (
                      <span className="ml-1 text-accent-red text-[10px] border border-accent-red/30 rounded px-1">THREAT</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  )
}
