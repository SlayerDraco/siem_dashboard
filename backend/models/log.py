"""
Unified log schema and data models
"""
from datetime import datetime
from typing import Optional, List
from pydantic import BaseModel, Field
from enum import Enum


class Severity(str, Enum):
    CRITICAL = "critical"
    HIGH = "high"
    MEDIUM = "medium"
    LOW = "low"
    INFO = "info"


class EventType(str, Enum):
    AUTH_FAILURE = "auth_failure"
    AUTH_SUCCESS = "auth_success"
    SSH_BRUTE_FORCE = "ssh_brute_force"
    HTTP_REQUEST = "http_request"
    HTTP_ATTACK = "http_attack"
    FIREWALL_BLOCK = "firewall_block"
    FIREWALL_ALLOW = "firewall_allow"
    PRIVILEGE_ESCALATION = "privilege_escalation"
    FILE_ACCESS = "file_access"
    NETWORK_SCAN = "network_scan"
    MALWARE = "malware"
    UNKNOWN = "unknown"


class LogSource(str, Enum):
    SYSLOG = "syslog"
    FILE = "file"
    SIMULATION = "simulation"
    API = "api"


class GeoInfo(BaseModel):
    country_code: Optional[str] = None
    country_name: Optional[str] = None
    city: Optional[str] = None
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    asn: Optional[str] = None
    org: Optional[str] = None


class ThreatIntelInfo(BaseModel):
    is_malicious: bool = False
    threat_score: float = 0.0
    categories: List[str] = []
    source: Optional[str] = None


class NormalizedLog(BaseModel):
    """Unified log schema - all log sources normalize to this"""
    id: Optional[str] = None
    timestamp: datetime
    ingested_at: datetime = Field(default_factory=datetime.utcnow)
    source_ip: Optional[str] = None
    destination_ip: Optional[str] = None
    source_port: Optional[int] = None
    destination_port: Optional[int] = None
    username: Optional[str] = None
    hostname: Optional[str] = None
    event_type: EventType = EventType.UNKNOWN
    log_source: LogSource = LogSource.API
    severity: Severity = Severity.INFO
    message: str
    raw: Optional[str] = None
    geo: Optional[GeoInfo] = None
    threat_intel: Optional[ThreatIntelInfo] = None
    rule_matches: List[str] = []
    mitre_techniques: List[str] = []
    tags: List[str] = []
    anomaly_score: Optional[float] = None
    is_anomaly: bool = False

    class Config:
        use_enum_values = True


class AlertStatus(str, Enum):
    OPEN = "open"
    INVESTIGATING = "investigating"
    RESOLVED = "resolved"
    FALSE_POSITIVE = "false_positive"


class Alert(BaseModel):
    """Security alert"""
    id: Optional[str] = None
    created_at: datetime = Field(default_factory=datetime.utcnow)
    updated_at: datetime = Field(default_factory=datetime.utcnow)
    title: str
    description: str
    severity: Severity
    status: AlertStatus = AlertStatus.OPEN
    rule_id: Optional[str] = None
    rule_name: Optional[str] = None
    mitre_technique: Optional[str] = None
    source_ips: List[str] = []
    usernames: List[str] = []
    hostnames: List[str] = []
    event_count: int = 1
    log_ids: List[str] = []
    tags: List[str] = []
    assignee: Optional[str] = None
    notes: Optional[str] = None
    group_key: Optional[str] = None

    class Config:
        use_enum_values = True
