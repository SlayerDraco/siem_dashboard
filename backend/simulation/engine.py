"""
Log Simulation Engine
Generates realistic security event logs for testing and demo purposes
"""
import asyncio
import logging
import random
import string
from datetime import datetime, timezone, timedelta
from typing import List, AsyncGenerator

from core.redis import enqueue_log
from models.log import NormalizedLog, EventType, Severity, LogSource

logger = logging.getLogger(__name__)

# Realistic IP addresses for simulation
ATTACKER_IPS = [
    "185.220.101.42", "91.108.4.11", "194.165.16.77", "45.142.212.100",
    "23.129.64.14", "198.199.22.45", "167.71.13.200", "159.89.108.5",
    "46.166.148.177", "95.216.41.3", "116.31.116.55", "103.45.66.88",
]
INTERNAL_IPS = [
    "10.0.0.10", "10.0.0.20", "10.0.0.50", "192.168.1.5",
    "192.168.1.10", "172.16.0.5", "172.16.0.10",
]
USERNAMES = ["admin", "root", "ubuntu", "pi", "user", "deploy", "git", "www-data", "postgres", "oracle"]
HOSTNAMES = ["web-01", "db-01", "auth-server", "gateway", "mail-server", "vpn-gw"]

HTTP_PATHS = [
    "/", "/index.html", "/api/health", "/login", "/dashboard",
    "/etc/passwd", "/../../../etc/shadow", "/admin", "/wp-admin/login.php",
    "/phpmyadmin/", "/.env", "/config.php", "/?cmd=ls",
    "/api/users", "/api/logs", "/static/app.js",
    "/search?q=<script>alert(1)</script>",
    "/api?id=1%20UNION%20SELECT%20*%20FROM%20users",
]
HTTP_METHODS = ["GET", "POST", "PUT", "DELETE", "OPTIONS"]
HTTP_STATUS = [200, 200, 200, 200, 301, 302, 400, 401, 403, 404, 404, 500]

SUDO_COMMANDS = [
    "/bin/bash", "/usr/bin/python3 /tmp/exploit.py", "/bin/su -",
    "/usr/sbin/useradd attacker", "chmod 777 /etc/shadow",
]


def _rand_ip(attacker: bool = True) -> str:
    return random.choice(ATTACKER_IPS if attacker else INTERNAL_IPS)


def _rand_time(minutes_ago: int = 5) -> datetime:
    delta = random.uniform(0, minutes_ago * 60)
    return datetime.now(timezone.utc) - timedelta(seconds=delta)


async def generate_ssh_brute_force(
    target_ip: str = None,
    attacker_ip: str = None,
    attempts: int = None,
    succeed: bool = None,
) -> List[dict]:
    """Generate SSH brute force attack sequence"""
    attacker = attacker_ip or _rand_ip(True)
    target = target_ip or random.choice(INTERNAL_IPS)
    username = random.choice(USERNAMES)
    n_attempts = attempts or random.randint(5, 20)
    will_succeed = succeed if succeed is not None else random.random() > 0.5

    logs = []
    base_time = datetime.now(timezone.utc) - timedelta(seconds=n_attempts * 3)

    for i in range(n_attempts):
        ts = base_time + timedelta(seconds=i * random.uniform(1, 5))
        log = NormalizedLog(
            timestamp=ts,
            source_ip=attacker,
            destination_ip=target,
            source_port=random.randint(40000, 65535),
            destination_port=22,
            username=username,
            hostname=random.choice(HOSTNAMES),
            event_type=EventType.AUTH_FAILURE,
            log_source=LogSource.SIMULATION,
            severity=Severity.MEDIUM,
            message=f"SSH authentication failure for user '{username}' from {attacker}",
            tags=["ssh", "auth_failure", "simulation"],
        )
        logs.append(log.model_dump(mode="json"))

    if will_succeed:
        success_log = NormalizedLog(
            timestamp=base_time + timedelta(seconds=n_attempts * 4),
            source_ip=attacker,
            destination_ip=target,
            source_port=random.randint(40000, 65535),
            destination_port=22,
            username=username,
            hostname=random.choice(HOSTNAMES),
            event_type=EventType.AUTH_SUCCESS,
            log_source=LogSource.SIMULATION,
            severity=Severity.HIGH,
            message=f"SSH authentication success for user '{username}' from {attacker} (after brute force)",
            tags=["ssh", "auth_success", "simulation", "post_brute_force"],
        )
        logs.append(success_log.model_dump(mode="json"))

    return logs


async def generate_web_attack(
    attacker_ip: str = None,
    target_ip: str = None,
    count: int = None,
) -> List[dict]:
    """Generate web application attack logs"""
    attacker = attacker_ip or _rand_ip(True)
    target = target_ip or random.choice(INTERNAL_IPS)
    n = count or random.randint(3, 15)

    logs = []
    attack_paths = [p for p in HTTP_PATHS if any(
        x in p for x in ["..", "cmd=", "<script>", "UNION", ".env", "phpmyadmin", "wp-admin"]
    )]

    base_time = datetime.now(timezone.utc) - timedelta(seconds=n * 2)
    for i in range(n):
        path = random.choice(attack_paths)
        status = random.choice([200, 400, 403, 404, 500])
        method = random.choice(["GET", "POST"])
        ts = base_time + timedelta(seconds=i * random.uniform(0.5, 3))

        log = NormalizedLog(
            timestamp=ts,
            source_ip=attacker,
            destination_ip=target,
            destination_port=80,
            event_type=EventType.HTTP_ATTACK,
            log_source=LogSource.SIMULATION,
            severity=Severity.HIGH,
            message=f"HTTP {method} {path} -> {status} from {attacker}",
            tags=["http", "attack", "simulation"],
        )
        logs.append(log.model_dump(mode="json"))

    return logs


async def generate_firewall_scan(
    attacker_ip: str = None,
    target_ip: str = None,
    port_count: int = None,
) -> List[dict]:
    """Generate port scan simulation"""
    attacker = attacker_ip or _rand_ip(True)
    target = target_ip or random.choice(INTERNAL_IPS)
    n_ports = port_count or random.randint(20, 100)

    logs = []
    common_ports = [21, 22, 23, 25, 53, 80, 110, 143, 443, 445, 3306, 3389, 5432, 6379, 8080, 8443, 9200, 27017]
    ports = random.sample(range(1, 65535), min(n_ports, 1000))
    ports = sorted(set(common_ports + ports))[:n_ports]

    base_time = datetime.now(timezone.utc) - timedelta(seconds=60)
    for i, port in enumerate(ports):
        ts = base_time + timedelta(milliseconds=i * random.randint(50, 500))
        log = NormalizedLog(
            timestamp=ts,
            source_ip=attacker,
            destination_ip=target,
            source_port=random.randint(40000, 65535),
            destination_port=port,
            event_type=EventType.FIREWALL_BLOCK,
            log_source=LogSource.SIMULATION,
            severity=Severity.LOW,
            message=f"Firewall BLOCK: {attacker} -> {target}:{port}",
            tags=["firewall", "scan", "simulation"],
        )
        logs.append(log.model_dump(mode="json"))

    return logs


async def generate_privilege_escalation(
    attacker_ip: str = None,
    username: str = None,
) -> List[dict]:
    """Generate privilege escalation logs"""
    attacker = attacker_ip or _rand_ip(True)
    user = username or random.choice(USERNAMES)

    logs = []
    # First: successful SSH login
    logs.extend(await generate_ssh_brute_force(attacker_ip=attacker, attempts=3, succeed=True))

    # Then: sudo command
    log = NormalizedLog(
        timestamp=datetime.now(timezone.utc),
        source_ip=attacker,
        username=user,
        hostname=random.choice(HOSTNAMES),
        event_type=EventType.PRIVILEGE_ESCALATION,
        log_source=LogSource.SIMULATION,
        severity=Severity.HIGH,
        message=f"Sudo command by '{user}': {random.choice(SUDO_COMMANDS)}",
        tags=["sudo", "privilege_escalation", "simulation"],
    )
    logs.append(log.model_dump(mode="json"))
    return logs


async def generate_normal_traffic(count: int = 50) -> List[dict]:
    """Generate normal/benign traffic logs"""
    logs = []
    for _ in range(count):
        path = random.choice([p for p in HTTP_PATHS if not any(x in p for x in ["..", "cmd=", "<script>", "UNION"])])
        status = random.choice([200, 200, 200, 301, 404])
        src_ip = random.choice(ATTACKER_IPS + INTERNAL_IPS)
        method = random.choice(["GET", "GET", "GET", "POST"])

        log = NormalizedLog(
            timestamp=_rand_time(10),
            source_ip=src_ip,
            destination_ip=random.choice(INTERNAL_IPS),
            destination_port=random.choice([80, 443]),
            event_type=EventType.HTTP_REQUEST if status < 400 else EventType.UNKNOWN,
            log_source=LogSource.SIMULATION,
            severity=Severity.INFO,
            message=f"HTTP {method} {path} -> {status} from {src_ip}",
            tags=["http", "simulation"],
        )
        logs.append(log.model_dump(mode="json"))
    return logs


SCENARIOS = {
    "ssh_brute_force": generate_ssh_brute_force,
    "web_attack": generate_web_attack,
    "port_scan": generate_firewall_scan,
    "privilege_escalation": generate_privilege_escalation,
    "normal_traffic": generate_normal_traffic,
}


async def run_scenario(scenario_name: str, **kwargs) -> int:
    """Run a named simulation scenario and push to queue"""
    if scenario_name not in SCENARIOS:
        raise ValueError(f"Unknown scenario: {scenario_name}")

    generator = SCENARIOS[scenario_name]
    logs = await generator(**kwargs)

    for log in logs:
        await enqueue_log(log)

    logger.info(f"Scenario '{scenario_name}' queued {len(logs)} log entries")
    return len(logs)


async def replay_logs(log_data: List[dict], realtime: bool = False):
    """Replay a list of log entries"""
    for i, log in enumerate(log_data):
        await enqueue_log(log)
        if realtime and i < len(log_data) - 1:
            await asyncio.sleep(0.1)  # 100ms between events
