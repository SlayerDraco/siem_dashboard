export type Severity = 'critical' | 'high' | 'medium' | 'low' | 'info'
export type EventType =
  | 'auth_failure' | 'auth_success' | 'ssh_brute_force'
  | 'http_request' | 'http_attack' | 'firewall_block'
  | 'firewall_allow' | 'privilege_escalation' | 'file_access'
  | 'network_scan' | 'malware' | 'unknown'

export type AlertStatus = 'open' | 'investigating' | 'resolved' | 'false_positive'

export interface GeoInfo {
  country_code?: string
  country_name?: string
  city?: string
  latitude?: number
  longitude?: number
  asn?: string
  org?: string
}

export interface ThreatIntelInfo {
  is_malicious: boolean
  threat_score: number
  categories: string[]
  source?: string
}

export interface LogEntry {
  id: string
  timestamp: string
  ingested_at: string
  source_ip?: string
  destination_ip?: string
  source_port?: number
  destination_port?: number
  username?: string
  hostname?: string
  event_type: EventType
  log_source: string
  severity: Severity
  message: string
  raw?: string
  geo?: GeoInfo
  threat_intel?: ThreatIntelInfo
  rule_matches: string[]
  mitre_techniques: string[]
  tags: string[]
  anomaly_score?: number
  is_anomaly: boolean
}

export interface Alert {
  id: string
  created_at: string
  updated_at: string
  title: string
  description: string
  severity: Severity
  status: AlertStatus
  rule_id?: string
  rule_name?: string
  mitre_technique?: string
  source_ips: string[]
  usernames: string[]
  hostnames: string[]
  event_count: number
  log_ids: string[]
  tags: string[]
  assignee?: string
  notes?: string
}

export interface OverviewStats {
  logs_24h: number
  logs_1h: number
  unique_ips: number
  anomalies_24h: number
  threat_intel_hits: number
  alerts_open: number
  alerts_critical: number
  alerts_high: number
  queue_length: number
  by_severity: Record<string, number>
  by_event_type: Record<string, number>
}

export interface TimelineBucket {
  time: string
  count: number
  by_severity?: Record<string, number>
}

export interface GeoCountry {
  country_code: string
  country_name: string
  count: number
  lat?: number
  lon?: number
  top_ips: string[]
}

export interface TopIP {
  ip: string
  count: number
  country?: string
  is_malicious: boolean
  event_types: string[]
}

export interface User {
  username: string
  role: string
  full_name: string
}
