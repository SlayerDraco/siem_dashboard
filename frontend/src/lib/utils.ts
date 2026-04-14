import { Severity } from '@/types'
import { clsx, type ClassValue } from 'clsx'

export function cn(...inputs: ClassValue[]) {
  return clsx(inputs)
}

export const SEVERITY_COLORS: Record<Severity, string> = {
  critical: '#ff3b5c',
  high: '#ff8c42',
  medium: '#ffd60a',
  low: '#00ff9d',
  info: '#00d4ff',
}

export const SEVERITY_BG: Record<Severity, string> = {
  critical: 'bg-red-500/10 text-red-400 border border-red-500/30',
  high: 'bg-orange-500/10 text-orange-400 border border-orange-500/30',
  medium: 'bg-yellow-500/10 text-yellow-400 border border-yellow-500/30',
  low: 'bg-green-500/10 text-green-400 border border-green-500/30',
  info: 'bg-cyan-500/10 text-cyan-400 border border-cyan-500/30',
}

export const EVENT_TYPE_LABELS: Record<string, string> = {
  auth_failure: 'Auth Failure',
  auth_success: 'Auth Success',
  ssh_brute_force: 'SSH Brute Force',
  http_request: 'HTTP Request',
  http_attack: 'HTTP Attack',
  firewall_block: 'FW Block',
  firewall_allow: 'FW Allow',
  privilege_escalation: 'Priv. Escalation',
  file_access: 'File Access',
  network_scan: 'Port Scan',
  malware: 'Malware',
  unknown: 'Unknown',
}

export const EVENT_TYPE_COLORS: Record<string, string> = {
  auth_failure: '#ff8c42',
  auth_success: '#00ff9d',
  ssh_brute_force: '#ff3b5c',
  http_request: '#00d4ff',
  http_attack: '#ff3b5c',
  firewall_block: '#ffd60a',
  firewall_allow: '#00ff9d',
  privilege_escalation: '#ff3b5c',
  file_access: '#9d4edd',
  network_scan: '#ff8c42',
  malware: '#ff3b5c',
  unknown: '#8b9ab5',
}

export function formatTimestamp(ts: string | undefined | null): string {
  if (!ts) return '—'
  try {
    const d = new Date(ts)
    if (isNaN(d.getTime())) return ts
    return d.toLocaleString('en-US', {
      month: 'short', day: '2-digit',
      hour: '2-digit', minute: '2-digit', second: '2-digit',
      hour12: false,
    })
  } catch {
    return ts
  }
}

export function formatRelativeTime(ts: string | undefined | null): string {
  if (!ts) return '—'
  try {
    const now = Date.now()
    const diff = now - new Date(ts).getTime()
    if (isNaN(diff)) return '—'
    const secs = Math.floor(diff / 1000)
    if (secs < 0) return 'just now'
    if (secs < 60) return `${secs}s ago`
    const mins = Math.floor(secs / 60)
    if (mins < 60) return `${mins}m ago`
    const hrs = Math.floor(mins / 60)
    if (hrs < 24) return `${hrs}h ago`
    return `${Math.floor(hrs / 24)}d ago`
  } catch {
    return '—'
  }
}

export function formatNumber(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`
  return n.toString()
}

export function getSeverityIcon(severity: Severity): string {
  const icons: Record<Severity, string> = {
    critical: '🔴', high: '🟠', medium: '🟡', low: '🟢', info: '🔵',
  }
  return icons[severity] || '⚪'
}

export function truncate(str: string | undefined | null, len = 80): string {
  if (!str) return ''
  return str.length > len ? str.slice(0, len) + '…' : str
}
