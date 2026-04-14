"""
Threat Intelligence Enrichment
Checks IPs against blacklists and external threat feeds
"""
import logging
from typing import Optional
import httpx
from core.config import settings
from core.redis import cache_get, cache_set

logger = logging.getLogger(__name__)

# Built-in blacklist for demo (in production, load from file/DB)
KNOWN_BAD_IPS = {
    "185.220.101.0", "185.220.101.1", "185.220.101.2",
    "91.108.4.0", "91.108.4.1",
    "194.165.16.0", "194.165.17.0",
    "45.142.212.0", "45.142.213.0",
    "23.129.64.0", "23.129.64.1",
}

SUSPICIOUS_RANGES = [
    "185.220.", "91.108.", "194.165.", "45.142.", "23.129.",
    "198.199.", "167.71.", "159.89.",
]


async def enrich_threat_intel(ip: str) -> Optional[dict]:
    """Check IP against threat intelligence sources"""
    if not ip:
        return None

    # Check cache
    cache_key = f"threat:{ip}"
    cached = await cache_get(cache_key)
    if cached is not None:
        return cached if cached else None

    # Check local blacklist
    result = _check_local_blacklist(ip)

    # Try external API if configured
    if not result and settings.THREAT_INTEL_API_KEY:
        result = await _check_external_api(ip)

    # Cache result (even None = not malicious)
    await cache_set(cache_key, result or {}, ttl=3600)

    return result if result and result.get("is_malicious") else None


def _check_local_blacklist(ip: str) -> Optional[dict]:
    """Check against local blacklist"""
    if ip in KNOWN_BAD_IPS:
        return {
            "is_malicious": True,
            "threat_score": 95.0,
            "categories": ["known_malicious", "tor_exit_node"],
            "source": "local_blacklist",
        }

    for prefix in SUSPICIOUS_RANGES:
        if ip.startswith(prefix):
            return {
                "is_malicious": True,
                "threat_score": 75.0,
                "categories": ["suspicious_range"],
                "source": "local_blacklist",
            }

    return None


async def _check_external_api(ip: str) -> Optional[dict]:
    """Check AbuseIPDB or similar API"""
    try:
        async with httpx.AsyncClient(timeout=5.0) as client:
            response = await client.get(
                settings.THREAT_INTEL_API_URL,
                params={"ipAddress": ip, "maxAgeInDays": 90},
                headers={"Key": settings.THREAT_INTEL_API_KEY, "Accept": "application/json"},
            )
            if response.status_code == 200:
                data = response.json().get("data", {})
                abuse_score = data.get("abuseConfidenceScore", 0)
                if abuse_score > 25:
                    return {
                        "is_malicious": True,
                        "threat_score": float(abuse_score),
                        "categories": ["abuse_reported"],
                        "source": "abuseipdb",
                    }
    except Exception as e:
        logger.debug(f"Threat intel API error for {ip}: {e}")

    return None
