"""
Rule Engine - YAML-based Sigma-inspired detection rules
Supports: conditions, sequences, thresholds, time windows
"""
import asyncio
import json
import logging
import os
import time
from collections import defaultdict, deque
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional
import yaml

logger = logging.getLogger(__name__)

RULES_DIR = os.path.join(os.path.dirname(__file__), "..", "..", "infra", "rules")


class RuleEngine:
    """Evaluates detection rules against log events"""

    def __init__(self):
        self.rules: List[Dict] = []
        # Sliding windows for threshold/sequence rules: {rule_id: {key: deque}}
        self._windows: Dict[str, Dict[str, deque]] = defaultdict(lambda: defaultdict(deque))
        self._load_rules()

    def _load_rules(self):
        """Load all YAML rules from rules directory"""
        if not os.path.exists(RULES_DIR):
            logger.warning(f"Rules directory not found: {RULES_DIR}")
            self._load_builtin_rules()
            return

        for filename in os.listdir(RULES_DIR):
            if filename.endswith((".yml", ".yaml")):
                path = os.path.join(RULES_DIR, filename)
                try:
                    with open(path) as f:
                        rule = yaml.safe_load(f)
                        if rule:
                            self.rules.append(rule)
                            logger.debug(f"Loaded rule: {rule.get('name')}")
                except Exception as e:
                    logger.error(f"Failed to load rule {filename}: {e}")

        if not self.rules:
            self._load_builtin_rules()

        logger.info(f"Loaded {len(self.rules)} detection rules")

    def _load_builtin_rules(self):
        """Fallback built-in rules"""
        self.rules = [
            {
                "id": "ssh_brute_force",
                "name": "SSH Brute Force Attack",
                "description": "Multiple SSH authentication failures from same IP",
                "severity": "high",
                "mitre_techniques": ["T1110", "T1110.001"],
                "type": "threshold",
                "conditions": {
                    "event_type": "auth_failure",
                    "destination_port": 22,
                },
                "threshold": {"count": 5, "window_seconds": 300, "group_by": "source_ip"},
            },
            {
                "id": "ssh_brute_then_success",
                "name": "Brute Force Followed by Login Success",
                "description": "SSH brute force followed by successful login",
                "severity": "critical",
                "mitre_techniques": ["T1110", "T1078"],
                "type": "sequence",
                "sequence": [
                    {"event_type": "auth_failure", "count": 3},
                    {"event_type": "auth_success"},
                ],
                "window_seconds": 600,
                "group_by": "source_ip",
            },
            {
                "id": "web_attack",
                "name": "Web Application Attack",
                "description": "Detected web application attack signatures",
                "severity": "high",
                "mitre_techniques": ["T1190"],
                "type": "simple",
                "conditions": {"event_type": "http_attack"},
            },
            {
                "id": "privilege_escalation",
                "name": "Privilege Escalation via Sudo",
                "description": "User executed sudo command",
                "severity": "medium",
                "mitre_techniques": ["T1548.003"],
                "type": "simple",
                "conditions": {"event_type": "privilege_escalation"},
            },
            {
                "id": "firewall_repeated_blocks",
                "name": "Repeated Firewall Blocks from Same IP",
                "description": "IP repeatedly blocked by firewall",
                "severity": "medium",
                "mitre_techniques": ["T1046"],
                "type": "threshold",
                "conditions": {"event_type": "firewall_block"},
                "threshold": {"count": 10, "window_seconds": 60, "group_by": "source_ip"},
            },
            {
                "id": "threat_intel_match",
                "name": "Known Malicious IP",
                "description": "Connection from known malicious IP address",
                "severity": "critical",
                "mitre_techniques": ["T1071"],
                "type": "simple",
                "conditions": {"threat_intel.is_malicious": True},
            },
            {
                "id": "port_scan",
                "name": "Network Port Scan",
                "description": "Multiple connection attempts to different ports from same IP",
                "severity": "medium",
                "mitre_techniques": ["T1046"],
                "type": "threshold",
                "conditions": {"event_type": "firewall_block"},
                "threshold": {"count": 20, "window_seconds": 60, "group_by": "source_ip", "distinct_field": "destination_port"},
            },
        ]

    async def evaluate(self, log_data: dict) -> List[Dict]:
        """Evaluate all rules against a log entry. Returns list of matches."""
        matches = []
        for rule in self.rules:
            try:
                match = await self._evaluate_rule(rule, log_data)
                if match:
                    matches.append(match)
            except Exception as e:
                logger.error(f"Rule {rule.get('id')} evaluation error: {e}")
        return matches

    async def _evaluate_rule(self, rule: dict, log_data: dict) -> Optional[Dict]:
        """Evaluate a single rule"""
        rule_type = rule.get("type", "simple")

        if rule_type == "simple":
            return self._eval_simple(rule, log_data)
        elif rule_type == "threshold":
            return await self._eval_threshold(rule, log_data)
        elif rule_type == "sequence":
            return await self._eval_sequence(rule, log_data)

        return None

    def _eval_simple(self, rule: dict, log_data: dict) -> Optional[Dict]:
        """Simple condition match"""
        conditions = rule.get("conditions", {})
        if self._match_conditions(conditions, log_data):
            return self._make_match(rule, log_data)
        return None

    def _match_conditions(self, conditions: dict, log_data: dict) -> bool:
        """Check if all conditions match the log data"""
        for field, expected in conditions.items():
            actual = self._get_nested(log_data, field)
            if actual is None:
                return False
            if isinstance(expected, list):
                if actual not in expected:
                    return False
            elif actual != expected:
                return False
        return True

    def _get_nested(self, data: dict, field: str) -> Any:
        """Get nested field value using dot notation"""
        parts = field.split(".")
        current = data
        for part in parts:
            if isinstance(current, dict):
                current = current.get(part)
            else:
                return None
        return current

    async def _eval_threshold(self, rule: dict, log_data: dict) -> Optional[Dict]:
        """Threshold-based detection with sliding time window"""
        conditions = rule.get("conditions", {})
        if not self._match_conditions(conditions, log_data):
            return None

        threshold_cfg = rule.get("threshold", {})
        window_seconds = threshold_cfg.get("window_seconds", 300)
        required_count = threshold_cfg.get("count", 5)
        group_by = threshold_cfg.get("group_by", "source_ip")

        key = self._get_nested(log_data, group_by)
        if not key:
            return None

        rule_id = rule["id"]
        now = time.time()
        window = self._windows[rule_id][key]

        # Add current event
        window.append(now)

        # Remove expired events
        while window and window[0] < now - window_seconds:
            window.popleft()

        if len(window) >= required_count:
            # Clear window to avoid repeated alerts for same burst
            self._windows[rule_id][key].clear()
            return self._make_match(rule, log_data, event_count=required_count)

        return None

    async def _eval_sequence(self, rule: dict, log_data: dict) -> Optional[Dict]:
        """Sequence detection - tracks ordered event patterns"""
        sequence = rule.get("sequence", [])
        window_seconds = rule.get("window_seconds", 600)
        group_by = rule.get("group_by", "source_ip")

        key = self._get_nested(log_data, group_by)
        if not key:
            return None

        rule_id = rule["id"]
        now = time.time()

        # Initialize state for this key
        if key not in self._windows[rule_id]:
            self._windows[rule_id][key] = deque()

        seq_window = self._windows[rule_id][key]

        # Store event with timestamp and type
        seq_window.append({
            "time": now,
            "event_type": log_data.get("event_type"),
        })

        # Remove expired
        while seq_window and seq_window[0]["time"] < now - window_seconds:
            seq_window.popleft()

        # Check if sequence is satisfied
        events = list(seq_window)
        if self._check_sequence(sequence, events):
            self._windows[rule_id][key].clear()
            return self._make_match(rule, log_data)

        return None

    def _check_sequence(self, sequence: list, events: list) -> bool:
        """Check if events satisfy the required sequence"""
        seq_idx = 0
        counts = defaultdict(int)

        for event in events:
            if seq_idx >= len(sequence):
                break
            expected = sequence[seq_idx]
            if event["event_type"] == expected.get("event_type"):
                counts[seq_idx] += 1
                required_count = expected.get("count", 1)
                if counts[seq_idx] >= required_count:
                    seq_idx += 1

        return seq_idx >= len(sequence)

    def _make_match(self, rule: dict, log_data: dict, event_count: int = 1) -> Dict:
        return {
            "rule_id": rule["id"],
            "rule_name": rule["name"],
            "description": rule.get("description", ""),
            "severity": rule.get("severity", "medium"),
            "mitre_techniques": rule.get("mitre_techniques", []),
            "event_count": event_count,
        }
