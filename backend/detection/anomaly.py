"""
Anomaly Detection
Z-score based statistical anomaly detection + threshold spike detection
"""
import asyncio
import logging
import math
import time
from collections import defaultdict, deque
from typing import Dict, Deque
from core.config import settings

logger = logging.getLogger(__name__)


class EventWindow:
    """Sliding window of event counts"""

    def __init__(self, window_minutes: int = 60):
        self.window_seconds = window_minutes * 60
        self.events: Deque[float] = deque()

    def add(self, timestamp: float = None):
        now = timestamp or time.time()
        self.events.append(now)
        self._cleanup(now)

    def _cleanup(self, now: float):
        while self.events and self.events[0] < now - self.window_seconds:
            self.events.popleft()

    def count(self) -> int:
        self._cleanup(time.time())
        return len(self.events)

    def rate_per_minute(self) -> float:
        count = self.count()
        return count / (self.window_seconds / 60)


class AnomalyDetector:
    """Statistical anomaly detector using Z-score and spike detection"""

    def __init__(self):
        # Per-source-IP event windows
        self._ip_windows: Dict[str, EventWindow] = defaultdict(
            lambda: EventWindow(settings.ZSCORE_WINDOW_MINUTES)
        )
        # Historical baseline per event type
        self._baselines: Dict[str, deque] = defaultdict(lambda: deque(maxlen=1440))  # 24h of minutes
        self._last_minute: Dict[str, int] = defaultdict(int)
        self._last_minute_ts: float = time.time()
        self._per_minute_counts: Dict[str, deque] = defaultdict(lambda: deque(maxlen=60))

    async def score(self, log_data: dict) -> float:
        """Calculate anomaly score for a log entry. Returns z-score."""
        scores = []

        source_ip = log_data.get("source_ip")
        event_type = log_data.get("event_type", "unknown")

        # Score 1: IP-based rate anomaly
        if source_ip:
            ip_score = self._score_ip_rate(source_ip)
            scores.append(ip_score)

        # Score 2: Event type frequency anomaly
        type_score = self._score_event_type(event_type)
        scores.append(type_score)

        # Score 3: Spike detection
        spike_score = self._detect_spike(event_type)
        scores.append(spike_score)

        return max(scores) if scores else 0.0

    def _score_ip_rate(self, ip: str) -> float:
        """Z-score for request rate from a specific IP"""
        window = self._ip_windows[ip]
        window.add()
        count = window.count()

        # Collect rate stats across all IPs
        all_counts = [w.count() for w in self._ip_windows.values()]
        if len(all_counts) < 5:
            return 0.0

        mean = sum(all_counts) / len(all_counts)
        variance = sum((x - mean) ** 2 for x in all_counts) / len(all_counts)
        std = math.sqrt(variance) if variance > 0 else 1.0

        z_score = (count - mean) / std
        return max(0.0, z_score)

    def _score_event_type(self, event_type: str) -> float:
        """Z-score based on event type historical frequency"""
        now = time.time()
        minute_key = int(now / 60)

        # Accumulate current minute
        self._last_minute[event_type] += 1

        # When minute changes, record and update baseline
        if minute_key != int(self._last_minute_ts / 60):
            for et, count in self._last_minute.items():
                self._per_minute_counts[et].append(count)
            self._last_minute.clear()
            self._last_minute_ts = now

        history = list(self._per_minute_counts[event_type])
        if len(history) < 10:
            return 0.0

        mean = sum(history) / len(history)
        variance = sum((x - mean) ** 2 for x in history) / len(history)
        std = math.sqrt(variance) if variance > 0 else 1.0
        current = self._last_minute.get(event_type, 0)

        z_score = (current - mean) / std
        return max(0.0, z_score)

    def _detect_spike(self, event_type: str) -> float:
        """Detect sudden spikes vs recent average"""
        history = list(self._per_minute_counts[event_type])
        if len(history) < 5:
            return 0.0

        recent_avg = sum(history[-5:]) / 5
        older_avg = sum(history[:-5]) / max(len(history) - 5, 1)

        if older_avg < 1:
            return 0.0

        spike_ratio = recent_avg / older_avg
        if spike_ratio >= settings.SPIKE_MULTIPLIER:
            # Convert to z-score-like value
            return spike_ratio
        return 0.0
