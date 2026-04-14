'use client'
import { useEffect, useState, useCallback } from 'react'
import {
  Activity, AlertTriangle, Globe, Shield,
  Cpu, Wifi, Server, TrendingUp
} from 'lucide-react'
import Sidebar from '@/components/dashboard/Sidebar'
import StatCard from '@/components/dashboard/StatCard'
import TimelineChart from '@/components/charts/TimelineChart'
import EventTypeChart from '@/components/charts/EventTypeChart'
import GeoMap from '@/components/charts/GeoMap'
import AlertPanel from '@/components/alerts/AlertPanel'
import LiveEventFeed from '@/components/feed/LiveEventFeed'
import { getOverview, getTimeline, getGeoData, getTopIPs } from '@/lib/api'
import { useAuthStore } from '@/store/auth'
import { formatNumber } from '@/lib/utils'
import { OverviewStats, TimelineBucket, GeoCountry, TopIP } from '@/types'
import { useRouter } from 'next/navigation'

export default function DashboardPage() {
  const { isAuthenticated, loadFromStorage } = useAuthStore()
  const router = useRouter()
  const [stats, setStats] = useState<OverviewStats | null>(null)
  const [timeline, setTimeline] = useState<TimelineBucket[]>([])
  const [geoData, setGeoData] = useState<GeoCountry[]>([])
  const [topIPs, setTopIPs] = useState<TopIP[]>([])
  const [loading, setLoading] = useState(true)
  const [lastRefresh, setLastRefresh] = useState<Date>(new Date())

  useEffect(() => {
    loadFromStorage()
  }, [loadFromStorage])

  useEffect(() => {
    if (!isAuthenticated) { router.replace('/login') }
  }, [isAuthenticated, router])

  const fetchData = useCallback(async () => {
    if (!isAuthenticated) return
    try {
      const [overviewRes, timelineRes, geoRes, topIPsRes] = await Promise.allSettled([
        getOverview(),
        getTimeline({ hours: 24, interval: 'hour' }),
        getGeoData({ hours: 24 }),
        getTopIPs({ hours: 24, limit: 10 }),
      ])
      if (overviewRes.status === 'fulfilled') setStats(overviewRes.value.data)
      if (timelineRes.status === 'fulfilled') setTimeline(timelineRes.value.data.timeline || [])
      if (geoRes.status === 'fulfilled') setGeoData(geoRes.value.data.countries || [])
      if (topIPsRes.status === 'fulfilled') setTopIPs(topIPsRes.value.data.top_ips || [])
      setLastRefresh(new Date())
    } catch (e) {
      console.error('Dashboard fetch error:', e)
    } finally { setLoading(false) }
  }, [isAuthenticated])

  useEffect(() => {
    fetchData()
    const interval = setInterval(fetchData, 30000)
    return () => clearInterval(interval)
  }, [fetchData])

  if (!isAuthenticated) return null

  return (
    <div className="flex h-screen overflow-hidden bg-bg-primary">
      <Sidebar alertCount={stats?.alerts_open} />

      <main className="flex-1 overflow-y-auto ml-16 lg:ml-56">
        {/* Header */}
        <div className="sticky top-0 z-30 bg-bg-primary/90 backdrop-blur-sm border-b border-border-primary px-6 py-4 flex items-center justify-between">
          <div>
            <h1 className="font-display text-xl font-bold text-text-primary">Security Dashboard</h1>
            <p className="text-xs text-text-muted">
              Last updated: {lastRefresh.toLocaleTimeString()} · Auto-refresh every 30s
            </p>
          </div>
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1.5">
              <span className="status-dot live" />
              <span className="text-xs text-accent-green font-medium">LIVE</span>
            </div>
            <button
              onClick={fetchData}
              className="text-xs px-3 py-1.5 rounded-lg bg-bg-secondary border border-border-primary text-text-secondary hover:text-text-primary transition-colors"
            >
              Refresh
            </button>
          </div>
        </div>

        <div className="p-6 space-y-6">
          {/* Stats Row */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard
              label="Events (24h)"
              value={loading ? '—' : formatNumber(stats?.logs_24h || 0)}
              icon={Activity}
              color="cyan"
              subtitle={`${formatNumber(stats?.logs_1h || 0)} in last hour`}
            />
            <StatCard
              label="Open Alerts"
              value={loading ? '—' : stats?.alerts_open || 0}
              icon={AlertTriangle}
              color={stats?.alerts_critical ? 'red' : 'orange'}
              subtitle={`${stats?.alerts_critical || 0} critical, ${stats?.alerts_high || 0} high`}
              pulse={(stats?.alerts_critical ?? 0) > 0}
            />
            <StatCard
              label="Unique Source IPs"
              value={loading ? '—' : formatNumber(stats?.unique_ips || 0)}
              icon={Globe}
              color="yellow"
              subtitle={`${stats?.threat_intel_hits || 0} known threats`}
            />
            <StatCard
              label="Anomalies (24h)"
              value={loading ? '—' : stats?.anomalies_24h || 0}
              icon={TrendingUp}
              color={stats?.anomalies_24h ? 'orange' : 'green'}
              subtitle="Statistical outliers detected"
            />
          </div>

          {/* Timeline + Event Types */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <div className="lg:col-span-2 siem-card p-4">
              <h3 className="text-sm font-medium text-text-primary mb-4">Event Timeline (24h)</h3>
              {loading ? (
                <div className="h-48 flex items-center justify-center text-text-muted text-sm">Loading...</div>
              ) : (
                <TimelineChart data={timeline} height={192} />
              )}
            </div>
            <div className="siem-card p-4">
              <h3 className="text-sm font-medium text-text-primary mb-4">Event Types</h3>
              {loading ? (
                <div className="h-48 flex items-center justify-center text-text-muted text-sm">Loading...</div>
              ) : (
                <EventTypeChart data={stats?.by_event_type || {}} height={160} />
              )}
            </div>
          </div>

          {/* Middle row: GeoMap + Top IPs */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="siem-card p-4">
              <h3 className="text-sm font-medium text-text-primary mb-3">Attack Origins</h3>
              <GeoMap countries={geoData} />
            </div>
            <div className="siem-card p-4">
              <h3 className="text-sm font-medium text-text-primary mb-3">Top Source IPs</h3>
              <table className="siem-table">
                <thead>
                  <tr>
                    <th>IP Address</th>
                    <th>Country</th>
                    <th>Events</th>
                    <th>Threat</th>
                  </tr>
                </thead>
                <tbody>
                  {loading ? (
                    <tr><td colSpan={4} className="text-center text-text-muted py-4">Loading...</td></tr>
                  ) : topIPs.length === 0 ? (
                    <tr><td colSpan={4} className="text-center text-text-muted py-4">No data</td></tr>
                  ) : topIPs.map(ip => (
                    <tr key={ip.ip}>
                      <td className="font-mono text-xs text-accent-cyan">{ip.ip}</td>
                      <td className="text-xs text-text-secondary">{ip.country || '—'}</td>
                      <td className="text-xs font-bold text-text-primary">{formatNumber(ip.count)}</td>
                      <td>
                        {ip.is_malicious ? (
                          <span className="badge-critical text-[10px] px-1.5 py-0.5 rounded font-mono uppercase">MALICIOUS</span>
                        ) : (
                          <span className="text-text-muted text-xs">—</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Bottom: Alert Panel + Live Feed */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 h-[420px]">
            <AlertPanel />
            <LiveEventFeed />
          </div>
        </div>
      </main>
    </div>
  )
}
