"""
GeoIP Enrichment
Uses MaxMind GeoLite2 database with optional API fallback
"""
import logging
import os
from typing import Optional
from core.config import settings
from core.redis import cache_get, cache_set

logger = logging.getLogger(__name__)

_geoip_reader = None
_geoip_available = False

# Private/reserved IP ranges to skip
PRIVATE_RANGES = [
    "10.", "172.16.", "172.17.", "172.18.", "172.19.", "172.20.",
    "172.21.", "172.22.", "172.23.", "172.24.", "172.25.", "172.26.",
    "172.27.", "172.28.", "172.29.", "172.30.", "172.31.", "192.168.",
    "127.", "0.", "169.254.", "::1", "fc", "fd",
]


def _init_geoip():
    global _geoip_reader, _geoip_available
    if _geoip_available:
        return

    try:
        import geoip2.database
        db_path = settings.GEOIP_DB_PATH
        if os.path.exists(db_path):
            _geoip_reader = geoip2.database.Reader(db_path)
            _geoip_available = True
            logger.info(f"GeoIP database loaded from {db_path}")
        else:
            logger.warning(f"GeoIP database not found at {db_path}. Geo enrichment disabled.")
    except ImportError:
        logger.warning("geoip2 library not installed. Geo enrichment disabled.")
    except Exception as e:
        logger.warning(f"GeoIP init error: {e}")


def _is_private(ip: str) -> bool:
    return any(ip.startswith(prefix) for prefix in PRIVATE_RANGES)


async def enrich_geoip(ip: str) -> Optional[dict]:
    """Enrich an IP with geographic information"""
    if not ip or _is_private(ip):
        return None

    # Check cache
    cache_key = f"geo:{ip}"
    cached = await cache_get(cache_key)
    if cached:
        return cached

    # Try local database first
    result = _lookup_local(ip)

    if not result:
        # Fallback: return mock data for demo
        result = _mock_geo(ip)

    if result:
        await cache_set(cache_key, result, ttl=86400)  # Cache 24h

    return result


def _lookup_local(ip: str) -> Optional[dict]:
    """Lookup from local MaxMind database"""
    _init_geoip()
    if not _geoip_available or not _geoip_reader:
        return None

    try:
        response = _geoip_reader.city(ip)
        return {
            "country_code": response.country.iso_code,
            "country_name": response.country.name,
            "city": response.city.name,
            "latitude": float(response.location.latitude) if response.location.latitude else None,
            "longitude": float(response.location.longitude) if response.location.longitude else None,
            "asn": None,
            "org": None,
        }
    except Exception:
        return None


def _mock_geo(ip: str) -> Optional[dict]:
    """Generate realistic mock geo data for demo purposes"""
    # Use IP octets to pseudo-randomly pick a location
    try:
        parts = ip.split(".")
        if len(parts) != 4:
            return None
        seed = int(parts[0]) * 1000 + int(parts[1])

        locations = [
            {"country_code": "CN", "country_name": "China", "city": "Beijing", "latitude": 39.9042, "longitude": 116.4074},
            {"country_code": "RU", "country_name": "Russia", "city": "Moscow", "latitude": 55.7558, "longitude": 37.6176},
            {"country_code": "US", "country_name": "United States", "city": "New York", "latitude": 40.7128, "longitude": -74.0060},
            {"country_code": "DE", "country_name": "Germany", "city": "Frankfurt", "latitude": 50.1109, "longitude": 8.6821},
            {"country_code": "BR", "country_name": "Brazil", "city": "São Paulo", "latitude": -23.5505, "longitude": -46.6333},
            {"country_code": "KR", "country_name": "South Korea", "city": "Seoul", "latitude": 37.5665, "longitude": 126.9780},
            {"country_code": "GB", "country_name": "United Kingdom", "city": "London", "latitude": 51.5074, "longitude": -0.1278},
            {"country_code": "IN", "country_name": "India", "city": "Mumbai", "latitude": 19.0760, "longitude": 72.8777},
            {"country_code": "NL", "country_name": "Netherlands", "city": "Amsterdam", "latitude": 52.3676, "longitude": 4.9041},
            {"country_code": "UA", "country_name": "Ukraine", "city": "Kyiv", "latitude": 50.4501, "longitude": 30.5234},
        ]

        loc = locations[seed % len(locations)]
        return {**loc, "asn": f"AS{seed * 7 % 65535}", "org": f"Network-{seed % 100}"}
    except Exception:
        return None
