"""Search API - Advanced search and saved searches"""
import json
import logging
from datetime import datetime, timezone
from typing import Optional, List
from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel

from core.config import settings
from core.elasticsearch import get_es
from core.redis import get_redis, cache_get, cache_set
from core.security import get_current_user, User

logger = logging.getLogger(__name__)
router = APIRouter()

SAVED_SEARCHES_KEY = "siem:saved_searches"


class SavedSearch(BaseModel):
    id: Optional[str] = None
    name: str
    description: Optional[str] = None
    query: dict
    created_by: Optional[str] = None
    created_at: Optional[str] = None


@router.post("/")
async def run_search(
    payload: dict,
    current_user: User = Depends(get_current_user),
):
    """Execute an Elasticsearch query directly"""
    try:
        es = get_es()
        query = payload.get("query", {"match_all": {}})
        aggs = payload.get("aggregations", {})
        size = min(payload.get("size", 50), 500)
        from_idx = payload.get("from", 0)

        response = await es.search(
            index=settings.ES_LOG_INDEX,
            query=query,
            aggregations=aggs if aggs else None,
            size=size,
            from_=from_idx,
            sort=payload.get("sort", [{"timestamp": {"order": "desc"}}]),
        )

        hits = [{"id": h["_id"], **h["_source"]} for h in response["hits"]["hits"]]
        return {
            "total": response["hits"]["total"]["value"],
            "hits": hits,
            "aggregations": response.get("aggregations", {}),
            "took_ms": response.get("took", 0),
        }
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))


@router.get("/pivot")
async def pivot_investigation(
    ip: Optional[str] = Query(None),
    username: Optional[str] = Query(None),
    hostname: Optional[str] = Query(None),
    hours: int = Query(24),
    current_user: User = Depends(get_current_user),
):
    """Investigation pivot - get all events related to an IP/user/host"""
    from datetime import timedelta
    es = get_es()

    filters = []
    start = (datetime.now(timezone.utc) - timedelta(hours=hours)).isoformat()
    filters.append({"range": {"timestamp": {"gte": start}}})

    if ip:
        filters.append({"bool": {"should": [
            {"term": {"source_ip": ip}},
            {"term": {"destination_ip": ip}},
        ]}})
    if username:
        filters.append({"term": {"username": username}})
    if hostname:
        filters.append({"term": {"hostname": hostname}})

    if not any([ip, username, hostname]):
        raise HTTPException(status_code=400, detail="At least one pivot field required")

    try:
        response = await es.search(
            index=settings.ES_LOG_INDEX,
            query={"bool": {"filter": filters}},
            size=200,
            sort=[{"timestamp": {"order": "desc"}}],
            aggs={
                "event_types": {"terms": {"field": "event_type"}},
                "related_ips": {"terms": {"field": "source_ip", "size": 20}},
                "related_users": {"terms": {"field": "username", "size": 20}},
                "timeline": {
                    "date_histogram": {
                        "field": "timestamp",
                        "calendar_interval": "hour",
                        "min_doc_count": 0,
                    }
                },
            }
        )

        hits = [{"id": h["_id"], **h["_source"]} for h in response["hits"]["hits"]]
        aggs = response.get("aggregations", {})

        return {
            "total": response["hits"]["total"]["value"],
            "events": hits,
            "summary": {
                "event_types": {b["key"]: b["doc_count"] for b in aggs.get("event_types", {}).get("buckets", [])},
                "related_ips": [b["key"] for b in aggs.get("related_ips", {}).get("buckets", [])],
                "related_users": [b["key"] for b in aggs.get("related_users", {}).get("buckets", [])],
                "timeline": [
                    {"time": b["key_as_string"], "count": b["doc_count"]}
                    for b in aggs.get("timeline", {}).get("buckets", [])
                ],
            }
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/saved")
async def list_saved_searches(current_user: User = Depends(get_current_user)):
    """List all saved searches"""
    redis = get_redis()
    try:
        data = await redis.get(SAVED_SEARCHES_KEY)
        searches = json.loads(data) if data else []
        return {"searches": searches}
    except Exception:
        return {"searches": []}


@router.post("/saved")
async def save_search(
    search: SavedSearch,
    current_user: User = Depends(get_current_user),
):
    """Save a search for later use"""
    import uuid
    redis = get_redis()

    search.id = str(uuid.uuid4())
    search.created_by = current_user.username
    search.created_at = datetime.now(timezone.utc).isoformat()

    data = await redis.get(SAVED_SEARCHES_KEY)
    searches = json.loads(data) if data else []
    searches.append(search.model_dump())

    await redis.set(SAVED_SEARCHES_KEY, json.dumps(searches))
    return search


@router.delete("/saved/{search_id}")
async def delete_saved_search(
    search_id: str,
    current_user: User = Depends(get_current_user),
):
    """Delete a saved search"""
    redis = get_redis()
    data = await redis.get(SAVED_SEARCHES_KEY)
    searches = json.loads(data) if data else []
    searches = [s for s in searches if s.get("id") != search_id]
    await redis.set(SAVED_SEARCHES_KEY, json.dumps(searches))
    return {"status": "deleted"}
