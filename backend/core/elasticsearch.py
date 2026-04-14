"""
Elasticsearch client and index initialization
"""
import logging
from elasticsearch import AsyncElasticsearch
from core.config import settings

logger = logging.getLogger(__name__)

es_client: AsyncElasticsearch | None = None


def get_es() -> AsyncElasticsearch:
    if es_client is None:
        raise RuntimeError("Elasticsearch not initialized")
    return es_client


LOG_INDEX_MAPPING = {
    "mappings": {
        "properties": {
            "timestamp": {"type": "date"},
            "ingested_at": {"type": "date"},
            "source_ip": {"type": "ip"},
            "destination_ip": {"type": "ip"},
            "source_port": {"type": "integer"},
            "destination_port": {"type": "integer"},
            "username": {"type": "keyword"},
            "hostname": {"type": "keyword"},
            "event_type": {"type": "keyword"},
            "log_source": {"type": "keyword"},
            "severity": {"type": "keyword"},
            "message": {"type": "text", "fields": {"keyword": {"type": "keyword", "ignore_above": 512}}},
            "raw": {"type": "text", "index": False},
            "geo": {
                "properties": {
                    "country_code": {"type": "keyword"},
                    "country_name": {"type": "keyword"},
                    "city": {"type": "keyword"},
                    "location": {"type": "geo_point"},
                    "asn": {"type": "keyword"},
                    "org": {"type": "keyword"},
                }
            },
            "threat_intel": {
                "properties": {
                    "is_malicious": {"type": "boolean"},
                    "threat_score": {"type": "float"},
                    "categories": {"type": "keyword"},
                    "source": {"type": "keyword"},
                }
            },
            "rule_matches": {"type": "keyword"},
            "mitre_techniques": {"type": "keyword"},
            "tags": {"type": "keyword"},
            "anomaly_score": {"type": "float"},
            "is_anomaly": {"type": "boolean"},
        }
    },
    "settings": {
        "number_of_shards": 2,
        "number_of_replicas": 0,
        "refresh_interval": "1s",
        "index": {
            "sort.field": "timestamp",
            "sort.order": "desc",
        }
    }
}

ALERT_INDEX_MAPPING = {
    "mappings": {
        "properties": {
            "id": {"type": "keyword"},
            "created_at": {"type": "date"},
            "updated_at": {"type": "date"},
            "title": {"type": "text", "fields": {"keyword": {"type": "keyword"}}},
            "description": {"type": "text"},
            "severity": {"type": "keyword"},
            "status": {"type": "keyword"},
            "rule_id": {"type": "keyword"},
            "rule_name": {"type": "keyword"},
            "mitre_technique": {"type": "keyword"},
            "source_ips": {"type": "ip"},
            "usernames": {"type": "keyword"},
            "hostnames": {"type": "keyword"},
            "event_count": {"type": "integer"},
            "log_ids": {"type": "keyword"},
            "tags": {"type": "keyword"},
            "assignee": {"type": "keyword"},
            "notes": {"type": "text"},
            "group_key": {"type": "keyword"},
        }
    },
    "settings": {
        "number_of_shards": 1,
        "number_of_replicas": 0,
        "refresh_interval": "1s",
    }
}


async def init_elasticsearch():
    global es_client

    es_client = AsyncElasticsearch(
        hosts=[settings.ES_HOST],
        basic_auth=(settings.ES_USERNAME, settings.ES_PASSWORD) if settings.ES_PASSWORD else None,
        verify_certs=False,
        ssl_show_warn=False,
    )

    try:
        info = await es_client.info()
        logger.info(f"Connected to Elasticsearch {info['version']['number']}")
    except Exception as e:
        logger.error("Elasticsearch connection FAILED", exc_info=True)

    # Create indices
    await _ensure_index(settings.ES_LOG_INDEX, LOG_INDEX_MAPPING)
    await _ensure_index(settings.ES_ALERT_INDEX, ALERT_INDEX_MAPPING)


async def _ensure_index(index_name: str, mapping: dict):
    try:
        exists = await es_client.indices.exists(index=index_name)
        if not exists:
            await es_client.indices.create(index=index_name, body=mapping)
            logger.info(f"Created index: {index_name}")
        else:
            # Update mapping for existing index
            await es_client.indices.put_mapping(
                index=index_name,
                body=mapping["mappings"]
            )
            logger.debug(f"Index already exists: {index_name}")
    except Exception as e:
        logger.error(f"Error managing index {index_name}: {e}")
