"""
Log Parser - Normalizes various log formats to unified schema
Supports: Linux auth logs, Apache/Nginx access logs, Firewall logs, Syslog
"""
import re
import logging
from datetime import datetime, timezone
from typing import Optional
from models.log import NormalizedLog, EventType, Severity, LogSource

logger = logging.getLogger(__name__)

# Regex patterns
PATTERNS = {
    # SSH auth failure: Dec 15 10:23:45 server sshd[1234]: Failed password for user from 192.168.1.1 port 22 ssh2
    "ssh_failure": re.compile(
        r"(?P<month>\w+)\s+(?P<day>\d+)\s+(?P<time>\d+:\d+:\d+)\s+(?P<host>\S+)\s+sshd\[.*?\]:\s+Failed\s+\w+\s+for\s+(?:invalid\s+user\s+)?(?P<user>\S+)\s+from\s+(?P<ip>\d+\.\d+\.\d+\.\d+)\s+port\s+(?P<port>\d+)"
    ),
    # SSH auth success
    "ssh_success": re.compile(
        r"(?P<month>\w+)\s+(?P<day>\d+)\s+(?P<time>\d+:\d+:\d+)\s+(?P<host>\S+)\s+sshd\[.*?\]:\s+Accepted\s+\w+\s+for\s+(?P<user>\S+)\s+from\s+(?P<ip>\d+\.\d+\.\d+\.\d+)\s+port\s+(?P<port>\d+)"
    ),
    # Apache/Nginx combined log format
    "http_access": re.compile(
        r'(?P<ip>\d+\.\d+\.\d+\.\d+)\s+-\s+(?P<user>\S+)\s+\[(?P<time>[^\]]+)\]\s+"(?P<method>\S+)\s+(?P<path>\S+)\s+\S+"\s+(?P<status>\d+)\s+(?P<bytes>\d+)(?:\s+"(?P<referer>[^"]*)")?(?:\s+"(?P<ua>[^"]*)")?'
    ),
    # Firewall log (iptables style)
    "firewall": re.compile(
        r"(?P<month>\w+)\s+(?P<day>\d+)\s+(?P<time>\d+:\d+:\d+).*?(?:ACCEPT|DROP|BLOCK|DENY)\s+.*?SRC=(?P<src>\d+\.\d+\.\d+\.\d+)\s+DST=(?P<dst>\d+\.\d+\.\d+\.\d+)(?:.*?SPT=(?P<sport>\d+))?(?:.*?DPT=(?P<dport>\d+))?"
    ),
    # Generic syslog
    "syslog": re.compile(
        r"(?P<month>\w+)\s+(?P<day>\d+)\s+(?P<time>\d+:\d+:\d+)\s+(?P<host>\S+)\s+(?P<process>\S+):\s+(?P<message>.+)"
    ),
    # sudo/privilege escalation
    "sudo": re.compile(
        r"(?P<month>\w+)\s+(?P<day>\d+)\s+(?P<time>\d+:\d+:\d+)\s+(?P<host>\S+)\s+sudo.*:\s+(?P<user>\S+)\s+:.*COMMAND=(?P<command>.+)"
    ),
}

MONTH_MAP = {
    "Jan": 1, "Feb": 2, "Mar": 3, "Apr": 4, "May": 5, "Jun": 6,
    "Jul": 7, "Aug": 8, "Sep": 9, "Oct": 10, "Nov": 11, "Dec": 12,
}

HTTP_ATTACK_PATHS = [
    "/etc/passwd", "../", "cmd=", "exec(", "union+select", "union%20select",
    "<script>", "alert(", "javascript:", "/admin", "/.env", "/wp-admin",
    "phpinfo", "eval(", "base64_decode", "system(", "passthru(",
]


def parse_log_line(raw: str, source: LogSource = LogSource.SYSLOG) -> Optional[NormalizedLog]:
    """Parse a raw log line and return a normalized log entry"""
    raw = raw.strip()
    if not raw:
        return None

    # Try each parser in order
    for parser_name, handler in [
        ("ssh_failure", _parse_ssh_failure),
        ("ssh_success", _parse_ssh_success),
        ("http_access", _parse_http_access),
        ("firewall", _parse_firewall),
        ("sudo", _parse_sudo),
        ("syslog", _parse_syslog_generic),
    ]:
        try:
            result = handler(raw, source)
            if result:
                return result
        except Exception as e:
            logger.debug(f"Parser {parser_name} failed: {e}")

    # Fallback: create generic log entry
    return NormalizedLog(
        timestamp=datetime.now(timezone.utc),
        event_type=EventType.UNKNOWN,
        log_source=source,
        severity=Severity.INFO,
        message=raw[:1000],
        raw=raw,
    )


def _parse_syslog_time(month: str, day: str, time: str) -> datetime:
    """Parse syslog timestamp (no year - assume current year)"""
    now = datetime.now(timezone.utc)
    month_num = MONTH_MAP.get(month, 1)
    h, m, s = map(int, time.split(":"))
    return datetime(now.year, month_num, int(day), h, m, s, tzinfo=timezone.utc)


def _parse_ssh_failure(raw: str, source: LogSource) -> Optional[NormalizedLog]:
    m = PATTERNS["ssh_failure"].search(raw)
    if not m:
        return None
    return NormalizedLog(
        timestamp=_parse_syslog_time(m.group("month"), m.group("day"), m.group("time")),
        source_ip=m.group("ip"),
        source_port=int(m.group("port")),
        destination_port=22,
        username=m.group("user"),
        hostname=m.group("host"),
        event_type=EventType.AUTH_FAILURE,
        log_source=source,
        severity=Severity.MEDIUM,
        message=f"SSH authentication failure for user '{m.group('user')}' from {m.group('ip')}",
        raw=raw,
        tags=["ssh", "auth_failure"],
    )


def _parse_ssh_success(raw: str, source: LogSource) -> Optional[NormalizedLog]:
    m = PATTERNS["ssh_success"].search(raw)
    if not m:
        return None
    return NormalizedLog(
        timestamp=_parse_syslog_time(m.group("month"), m.group("day"), m.group("time")),
        source_ip=m.group("ip"),
        source_port=int(m.group("port")),
        destination_port=22,
        username=m.group("user"),
        hostname=m.group("host"),
        event_type=EventType.AUTH_SUCCESS,
        log_source=source,
        severity=Severity.INFO,
        message=f"SSH authentication success for user '{m.group('user')}' from {m.group('ip')}",
        raw=raw,
        tags=["ssh", "auth_success"],
    )


def _parse_http_access(raw: str, source: LogSource) -> Optional[NormalizedLog]:
    m = PATTERNS["http_access"].search(raw)
    if not m:
        return None

    path = m.group("path")
    status = int(m.group("status"))
    method = m.group("method")

    # Detect attacks
    is_attack = any(sig in path.lower() for sig in HTTP_ATTACK_PATHS)
    is_scan = status == 404 or method in ["OPTIONS", "TRACE"]

    if is_attack:
        event_type = EventType.HTTP_ATTACK
        severity = Severity.HIGH
        tags = ["http", "attack", "web"]
    elif is_scan:
        event_type = EventType.NETWORK_SCAN
        severity = Severity.LOW
        tags = ["http", "scan"]
    else:
        event_type = EventType.HTTP_REQUEST
        severity = Severity.INFO
        tags = ["http"]

    try:
        ts = datetime.strptime(m.group("time"), "%d/%b/%Y:%H:%M:%S %z")
    except ValueError:
        ts = datetime.now(timezone.utc)

    return NormalizedLog(
        timestamp=ts,
        source_ip=m.group("ip"),
        destination_port=80,
        username=m.group("user") if m.group("user") != "-" else None,
        event_type=event_type,
        log_source=source,
        severity=severity,
        message=f"HTTP {method} {path} -> {status} from {m.group('ip')}",
        raw=raw,
        tags=tags,
    )


def _parse_firewall(raw: str, source: LogSource) -> Optional[NormalizedLog]:
    m = PATTERNS["firewall"].search(raw)
    if not m:
        return None

    action = "BLOCK" if any(x in raw for x in ["DROP", "BLOCK", "DENY"]) else "ALLOW"

    return NormalizedLog(
        timestamp=_parse_syslog_time(m.group("month"), m.group("day"), m.group("time")),
        source_ip=m.group("src"),
        destination_ip=m.group("dst"),
        source_port=int(m.group("sport")) if m.group("sport") else None,
        destination_port=int(m.group("dport")) if m.group("dport") else None,
        event_type=EventType.FIREWALL_BLOCK if action == "BLOCK" else EventType.FIREWALL_ALLOW,
        log_source=source,
        severity=Severity.LOW if action == "ALLOW" else Severity.MEDIUM,
        message=f"Firewall {action}: {m.group('src')} -> {m.group('dst')}",
        raw=raw,
        tags=["firewall", action.lower()],
    )


def _parse_sudo(raw: str, source: LogSource) -> Optional[NormalizedLog]:
    m = PATTERNS["sudo"].search(raw)
    if not m:
        return None
    return NormalizedLog(
        timestamp=_parse_syslog_time(m.group("month"), m.group("day"), m.group("time")),
        username=m.group("user"),
        hostname=m.group("host"),
        event_type=EventType.PRIVILEGE_ESCALATION,
        log_source=source,
        severity=Severity.HIGH,
        message=f"Sudo command by '{m.group('user')}': {m.group('command')}",
        raw=raw,
        tags=["sudo", "privilege_escalation"],
    )


def _parse_syslog_generic(raw: str, source: LogSource) -> Optional[NormalizedLog]:
    m = PATTERNS["syslog"].search(raw)
    if not m:
        return None
    return NormalizedLog(
        timestamp=_parse_syslog_time(m.group("month"), m.group("day"), m.group("time")),
        hostname=m.group("host"),
        event_type=EventType.UNKNOWN,
        log_source=source,
        severity=Severity.INFO,
        message=m.group("message")[:500],
        raw=raw,
    )
