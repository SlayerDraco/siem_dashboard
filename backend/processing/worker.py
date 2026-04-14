"""
Log Processing Worker
Consumes logs from Redis queue, enriches them, applies rules, stores in Elasticsearch
"""
import asyncio
import json
import logging
import uuid
from datetime import datetime, timezone

from core.config import settings
from core.elasticsearch import get_es
from core.redis import get_redis
from enrichment.geoip import enrich_geoip
from enrichment.threat_intel import enrich_threat_intel
from detection.anomaly import AnomalyDetector
from rules.engine import RuleEngine
from alerting.manager import AlertManager
from models.log import NormalizedLog

logger = logging.getLogger(__name__)


class LogWorker:
    """Background worker that processes logs from the Redis queue"""

    def __init__(self):
        self._running = False
        self.rule_engine = RuleEngine()
        self.anomaly_detector = AnomalyDetector()
        self.alert_manager = AlertManager()
        self._processed = 0
        self._errors = 0

    async def run(self):
        """Main processing loop"""
        self._running = True
        logger.info("Log processing worker started")

        while self._running:
            try:
                await self._process_batch()
            except Exception as e:
                logger.error(f"Worker error: {e}")
                self._errors += 1
                await asyncio.sleep(1)

    async def _process_batch(self):
        """Process a batch of logs from the queue"""
        redis = get_redis()
        es = get_es()

        batch = []
        for _ in range(settings.WORKER_BATCH_SIZE):
            item = await redis.lpop(settings.REDIS_LOG_QUEUE)
            if not item:
                break
            try:
                log_data = json.loads(item)
                batch.append(log_data)
            except Exception as e:
                logger.error(f"Failed to parse queued log: {e}")

        if not batch:
            await asyncio.sleep(settings.WORKER_SLEEP_MS / 1000)
            return

        # Process each log
        enriched_logs = []
        for log_data in batch:
            try:
                processed = await self._process_single(log_data)
                enriched_logs.append(processed)
            except Exception as e:
                logger.error(f"Failed to process log: {e}")
                self._errors += 1

        # Bulk index to Elasticsearch
        if enriched_logs:
            await self._bulk_index(enriched_logs)

        self._processed += len(enriched_logs)

    async def _process_single(self, log_data: dict) -> dict:
        """Enrich and process a single log entry"""
        # Ensure ID
        if "id" not in log_data or not log_data["id"]:
            log_data["id"] = str(uuid.uuid4())

        # Ensure ingested_at
        log_data["ingested_at"] = datetime.now(timezone.utc).isoformat()

        # Enrich with GeoIP
        source_ip = log_data.get("source_ip")
        if source_ip:
            geo = await enrich_geoip(source_ip)
            if geo:
                log_data["geo"] = geo

            # Enrich with threat intelligence
            threat = await enrich_threat_intel(source_ip)
            if threat:
                log_data["threat_intel"] = threat
                if threat.get("is_malicious"):
                    tags = log_data.get("tags", [])
                    tags.append("threat_intel")
                    log_data["tags"] = tags

        # Apply rule engine
        rule_matches = await self.rule_engine.evaluate(log_data)
        if rule_matches:
            log_data["rule_matches"] = [r["rule_id"] for r in rule_matches]
            log_data["mitre_techniques"] = list({
                m for r in rule_matches for m in r.get("mitre_techniques", [])
            })

            # Generate alerts for rule matches
            for match in rule_matches:
                await self.alert_manager.create_from_rule_match(log_data, match)

        # Anomaly detection
        anomaly_score = await self.anomaly_detector.score(log_data)
        log_data["anomaly_score"] = anomaly_score
        log_data["is_anomaly"] = anomaly_score > settings.ZSCORE_THRESHOLD

        if log_data["is_anomaly"]:
            await self.alert_manager.create_anomaly_alert(log_data, anomaly_score)

        return log_data

    async def _bulk_index(self, logs: list):
        """Bulk index logs to Elasticsearch"""
        try:
            es = get_es()
            operations = []
            for log in logs:
                operations.append({"index": {"_index": settings.ES_LOG_INDEX, "_id": log["id"]}})
                # Clean up None values for ES
                clean_log = {k: v for k, v in log.items() if v is not None}
                operations.append(clean_log)

            if operations:
                resp = await es.bulk(operations=operations, refresh=True)
                if resp.get("errors"):
                    error_count = sum(
                        1 for item in resp["items"]
                        if item.get("index", {}).get("error")
                    )
                    logger.warning(f"Bulk index had {error_count} errors")
        except Exception as e:
            logger.error(f"Bulk index error: {e}")

    async def stop(self):
        """Stop the worker"""
        self._running = False
        logger.info(f"Worker stopped. Processed: {self._processed}, Errors: {self._errors}")

    @property
    def stats(self):
        return {"processed": self._processed, "errors": self._errors}
