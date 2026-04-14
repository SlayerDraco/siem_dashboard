"""
Alert Manager
Creates, groups, deduplicates, and publishes security alerts
"""
import logging
import uuid
from collections import defaultdict
from datetime import datetime, timezone
from typing import Dict, Optional

from core.config import settings
from core.elasticsearch import get_es
from core.redis import publish_alert
from models.log import Alert, AlertStatus, Severity

logger = logging.getLogger(__name__)

# Alert grouping window - group similar alerts within this period (seconds)
GROUP_WINDOW = 300

# Track recent alert keys to avoid flooding
_recent_alerts: Dict[str, float] = {}


class AlertManager:
    """Manages security alert lifecycle"""

    def __init__(self):
        self._group_cache: Dict[str, dict] = {}

    async def create_from_rule_match(self, log_data: dict, rule_match: dict):
        """Create an alert from a rule engine match"""
        rule_id = rule_match["rule_id"]
        source_ip = log_data.get("source_ip", "unknown")
        username = log_data.get("username", "")

        # Grouping key: rule + source IP (group similar alerts)
        group_key = f"{rule_id}:{source_ip}"

        # Deduplicate: skip if same alert fired very recently
        import time
        now = time.time()
        if group_key in _recent_alerts and now - _recent_alerts[group_key] < GROUP_WINDOW:
            return
        _recent_alerts[group_key] = now

        # Clean old entries
        expired = [k for k, v in _recent_alerts.items() if now - v > GROUP_WINDOW * 2]
        for k in expired:
            del _recent_alerts[k]

        severity_map = {
            "critical": Severity.CRITICAL,
            "high": Severity.HIGH,
            "medium": Severity.MEDIUM,
            "low": Severity.LOW,
        }

        alert = Alert(
            id=str(uuid.uuid4()),
            title=rule_match["rule_name"],
            description=rule_match.get("description", "Rule match detected"),
            severity=severity_map.get(rule_match.get("severity", "medium"), Severity.MEDIUM),
            status=AlertStatus.OPEN,
            rule_id=rule_id,
            rule_name=rule_match["rule_name"],
            mitre_technique=rule_match.get("mitre_techniques", [None])[0],
            source_ips=[source_ip] if source_ip and source_ip != "unknown" else [],
            usernames=[username] if username else [],
            hostnames=[log_data.get("hostname", "")] if log_data.get("hostname") else [],
            event_count=rule_match.get("event_count", 1),
            log_ids=[log_data.get("id", "")],
            tags=rule_match.get("mitre_techniques", []),
            group_key=group_key,
        )

        await self._save_alert(alert)

    async def create_anomaly_alert(self, log_data: dict, anomaly_score: float):
        """Create an alert for detected anomaly"""
        source_ip = log_data.get("source_ip", "unknown")
        event_type = log_data.get("event_type", "unknown")

        group_key = f"anomaly:{event_type}:{source_ip}"

        import time
        now = time.time()
        if group_key in _recent_alerts and now - _recent_alerts[group_key] < GROUP_WINDOW:
            return
        _recent_alerts[group_key] = now

        severity = Severity.HIGH if anomaly_score > settings.ZSCORE_THRESHOLD * 2 else Severity.MEDIUM

        alert = Alert(
            id=str(uuid.uuid4()),
            title=f"Anomalous Activity Detected: {event_type.replace('_', ' ').title()}",
            description=f"Statistical anomaly detected (score: {anomaly_score:.2f}). "
                        f"Event type '{event_type}' from {source_ip} is significantly above baseline.",
            severity=severity,
            status=AlertStatus.OPEN,
            rule_id="anomaly_detection",
            rule_name="Anomaly Detection",
            source_ips=[source_ip] if source_ip and source_ip != "unknown" else [],
            event_count=1,
            log_ids=[log_data.get("id", "")],
            tags=["anomaly", "statistical"],
            group_key=group_key,
        )

        await self._save_alert(alert)

    async def _save_alert(self, alert: Alert):
        """Persist alert to Elasticsearch and broadcast via Redis"""
        try:
            es = get_es()
            alert_dict = alert.model_dump(mode="json")
            await es.index(
                index=settings.ES_ALERT_INDEX,
                id=alert.id,
                document=alert_dict,
                refresh=True,
            )
            # Publish to WebSocket subscribers
            await publish_alert(alert_dict)
            logger.info(f"Alert created: [{alert.severity}] {alert.title}")
        except Exception as e:
            logger.error(f"Failed to save alert: {e}")

    async def update_alert_status(self, alert_id: str, status: str, assignee: Optional[str] = None, notes: Optional[str] = None):
        """Update alert status"""
        try:
            es = get_es()
            update_doc = {
                "status": status,
                "updated_at": datetime.now(timezone.utc).isoformat(),
            }
            if assignee:
                update_doc["assignee"] = assignee
            if notes:
                update_doc["notes"] = notes

            await es.update(
                index=settings.ES_ALERT_INDEX,
                id=alert_id,
                doc=update_doc,
            )
        except Exception as e:
            logger.error(f"Failed to update alert: {e}")
