"""Stats API - Aggregations for dashboard visualizations"""
import logging
from datetime import datetime, timezone, timedelta
from typing import Optional
from fastapi import APIRouter, Depends, Query

from core.config import settings
from core.elasticsearch import get_es
from core.redis import get_queue_length
from core.security import get_current_user, User

logger = logging.getLogger(__name__)
router = APIRouter()


@router.get("/overview")
async def get_overview(current_user: User = Depends(get_current_user)):
    """High-level dashboard stats"""
    try:
        es = get_es()
        now = datetime.now(timezone.utc)
        last_24h = (now - timedelta(hours=24)).isoformat()
        last_1h = (now - timedelta(hours=1)).isoformat()

        # Log counts
        logs_resp = await es.search(
            index=settings.ES_LOG_INDEX,
            size=0,
            query={"range": {"timestamp": {"gte": last_24h}}},
            aggs={
                "by_severity": {"terms": {"field": "severity"}},
                "by_event_type": {"terms": {"field": "event_type", "size": 10}},
                "anomalies": {"filter": {"term": {"is_anomaly": True}}},
                "last_hour": {"filter": {"range": {"timestamp": {"gte": last_1h}}}},
                "threat_intel": {"filter": {"term": {"threat_intel.is_malicious": True}}},
                "unique_ips": {"cardinality": {"field": "source_ip"}},
            }
        )
        log_aggs = logs_resp.get("aggregations", {})

        # Alert counts
        alerts_resp = await es.search(
            index=settings.ES_ALERT_INDEX,
            size=0,
            query={"range": {"created_at": {"gte": last_24h}}},
            aggs={
                "open_alerts": {"filter": {"term": {"status": "open"}}},
                "critical": {"filter": {"term": {"severity": "critical"}}},
                "high": {"filter": {"term": {"severity": "high"}}},
            }
        )
        alert_aggs = alerts_resp.get("aggregations", {})

        queue_len = await get_queue_length()

        return {
            "logs_24h": logs_resp["hits"]["total"]["value"],
            "logs_1h": log_aggs.get("last_hour", {}).get("doc_count", 0),
            "unique_ips": log_aggs.get("unique_ips", {}).get("value", 0),
            "anomalies_24h": log_aggs.get("anomalies", {}).get("doc_count", 0),
            "threat_intel_hits": log_aggs.get("threat_intel", {}).get("doc_count", 0),
            "alerts_open": alert_aggs.get("open_alerts", {}).get("doc_count", 0),
            "alerts_critical": alert_aggs.get("critical", {}).get("doc_count", 0),
            "alerts_high": alert_aggs.get("high", {}).get("doc_count", 0),
            "queue_length": queue_len,
            "by_severity": {
                b["key"]: b["doc_count"]
                for b in log_aggs.get("by_severity", {}).get("buckets", [])
            },
            "by_event_type": {
                b["key"]: b["doc_count"]
                for b in log_aggs.get("by_event_type", {}).get("buckets", [])
            },
        }
    except Exception as e:
        logger.error(f"Overview stats error: {e}")
        return _empty_overview()


def _empty_overview():
    return {
        "logs_24h": 0, "logs_1h": 0, "unique_ips": 0,
        "anomalies_24h": 0, "threat_intel_hits": 0,
        "alerts_open": 0, "alerts_critical": 0, "alerts_high": 0,
        "queue_length": 0, "by_severity": {}, "by_event_type": {},
    }


@router.get("/timeline")
async def get_timeline(
    hours: int = Query(24, ge=1, le=168),
    interval: str = Query("hour"),
    event_type: Optional[str] = Query(None),
    current_user: User = Depends(get_current_user),
):
    """Event timeline with configurable interval"""
    try:
        es = get_es()
        start = (datetime.now(timezone.utc) - timedelta(hours=hours)).isoformat()

        query = {"range": {"timestamp": {"gte": start}}}
        if event_type:
            query = {"bool": {"filter": [
                {"range": {"timestamp": {"gte": start}}},
                {"term": {"event_type": event_type}},
            ]}}

        response = await es.search(
            index=settings.ES_LOG_INDEX,
            size=0,
            query=query,
            aggs={
                "timeline": {
                    "date_histogram": {
                        "field": "timestamp",
                        "calendar_interval": interval,
                        "min_doc_count": 0,
                        "extended_bounds": {"min": start, "max": "now"},
                    },
                    "aggs": {
                        "by_severity": {"terms": {"field": "severity"}},
                    }
                }
            }
        )

        buckets = response.get("aggregations", {}).get("timeline", {}).get("buckets", [])
        return {
            "timeline": [
                {
                    "time": b["key_as_string"],
                    "count": b["doc_count"],
                    "by_severity": {
                        s["key"]: s["doc_count"]
                        for s in b.get("by_severity", {}).get("buckets", [])
                    }
                }
                for b in buckets
            ]
        }
    except Exception as e:
        logger.error(f"Timeline error: {e}")
        return {"timeline": []}


@router.get("/geo")
async def get_geo_data(
    hours: int = Query(24),
    current_user: User = Depends(get_current_user),
):
    """GeoIP attack origins for map visualization"""
    try:
        es = get_es()
        start = (datetime.now(timezone.utc) - timedelta(hours=hours)).isoformat()

        response = await es.search(
            index=settings.ES_LOG_INDEX,
            size=0,
            query={
                "bool": {
                    "filter": [
                        {"range": {"timestamp": {"gte": start}}},
                        {"exists": {"field": "geo.location"}},
                    ]
                }
            },
            aggs={
                "by_country": {
                    "terms": {"field": "geo.country_code", "size": 50},
                    "aggs": {
                        "country_name": {"terms": {"field": "geo.country_name", "size": 1}},
                        "top_ips": {"terms": {"field": "source_ip", "size": 5}},
                        "lat": {"avg": {"field": "geo.latitude"}},
                        "lon": {"avg": {"field": "geo.longitude"}},
                    }
                }
            }
        )

        buckets = response.get("aggregations", {}).get("by_country", {}).get("buckets", [])
        return {
            "countries": [
                {
                    "country_code": b["key"],
                    "country_name": (b.get("country_name", {}).get("buckets", [{}])[0] or {}).get("key", b["key"]),
                    "count": b["doc_count"],
                    "lat": b.get("lat", {}).get("value"),
                    "lon": b.get("lon", {}).get("value"),
                    "top_ips": [ip["key"] for ip in b.get("top_ips", {}).get("buckets", [])],
                }
                for b in buckets
            ]
        }
    except Exception as e:
        logger.error(f"Geo data error: {e}")
        return {"countries": []}


@router.get("/top-ips")
async def get_top_ips(
    hours: int = Query(24),
    limit: int = Query(10, le=50),
    current_user: User = Depends(get_current_user),
):
    """Top source IPs by event count"""
    try:
        es = get_es()
        start = (datetime.now(timezone.utc) - timedelta(hours=hours)).isoformat()

        response = await es.search(
            index=settings.ES_LOG_INDEX,
            size=0,
            query={"range": {"timestamp": {"gte": start}}},
            aggs={
                "top_ips": {
                    "terms": {"field": "source_ip", "size": limit},
                    "aggs": {
                        "country": {"terms": {"field": "geo.country_code", "size": 1}},
                        "event_types": {"terms": {"field": "event_type", "size": 5}},
                        "threat": {"filter": {"term": {"threat_intel.is_malicious": True}}},
                    }
                }
            }
        )

        buckets = response.get("aggregations", {}).get("top_ips", {}).get("buckets", [])
        return {
            "top_ips": [
                {
                    "ip": b["key"],
                    "count": b["doc_count"],
                    "country": (b.get("country", {}).get("buckets", [{}])[0] or {}).get("key"),
                    "is_malicious": b.get("threat", {}).get("doc_count", 0) > 0,
                    "event_types": [e["key"] for e in b.get("event_types", {}).get("buckets", [])],
                }
                for b in buckets
            ]
        }
    except Exception as e:
        logger.error(f"Top IPs error: {e}")
        return {"top_ips": []}


@router.get("/mitre")
async def get_mitre_coverage(current_user: User = Depends(get_current_user)):
    """MITRE ATT&CK technique coverage"""
    try:
        es = get_es()
        response = await es.search(
            index=settings.ES_ALERT_INDEX,
            size=0,
            aggs={
                "techniques": {
                    "terms": {"field": "mitre_technique", "size": 50}
                }
            }
        )
        buckets = response.get("aggregations", {}).get("techniques", {}).get("buckets", [])

        MITRE_NAMES = {
            "T1110": "Brute Force",
            "T1110.001": "Password Guessing",
            "T1078": "Valid Accounts",
            "T1190": "Exploit Public-Facing Application",
            "T1548.003": "Sudo and Sudo Caching",
            "T1046": "Network Service Discovery",
            "T1071": "Application Layer Protocol",
        }

        return {
            "techniques": [
                {
                    "technique_id": b["key"],
                    "name": MITRE_NAMES.get(b["key"], b["key"]),
                    "count": b["doc_count"],
                }
                for b in buckets if b["key"]
            ]
        }
    except Exception as e:
        return {"techniques": []}
