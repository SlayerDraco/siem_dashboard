"""
Logs API - Query, filter, and ingest log entries
"""
import logging
from datetime import datetime, timezone
from typing import Optional, List
from fastapi import APIRouter, Depends, HTTPException, Query, UploadFile, File
from pydantic import BaseModel

from core.config import settings
from core.elasticsearch import get_es
from core.security import get_current_user, User
from core.redis import enqueue_log
from ingestion.parser import parse_log_line
from models.log import LogSource, NormalizedLog

logger = logging.getLogger(__name__)
router = APIRouter()


class LogQueryResponse(BaseModel):
    total: int
    logs: List[dict]
    took_ms: int


@router.get("/", response_model=LogQueryResponse)
async def query_logs(
    start: Optional[str] = Query(None, description="Start time ISO8601"),
    end: Optional[str] = Query(None, description="End time ISO8601"),
    source_ip: Optional[str] = Query(None),
    destination_ip: Optional[str] = Query(None),
    username: Optional[str] = Query(None),
    hostname: Optional[str] = Query(None),
    event_type: Optional[str] = Query(None),
    severity: Optional[str] = Query(None),
    log_source: Optional[str] = Query(None),
    is_anomaly: Optional[bool] = Query(None),
    search: Optional[str] = Query(None, description="Full-text search"),
    page: int = Query(1, ge=1),
    page_size: int = Query(50, ge=1, le=500),
    sort_field: str = Query("timestamp"),
    sort_order: str = Query("desc"),
    current_user: User = Depends(get_current_user),
):
    es = get_es()
    must_clauses = []
    filter_clauses = []

    # Time range filter
    time_range = {}
    if start:
        time_range["gte"] = start
    if end:
        time_range["lte"] = end
    if time_range:
        filter_clauses.append({"range": {"timestamp": time_range}})

    # Field filters
    field_filters = {
        "source_ip": source_ip,
        "destination_ip": destination_ip,
        "username": username,
        "hostname": hostname,
        "event_type": event_type,
        "severity": severity,
        "log_source": log_source,
    }
    for field, value in field_filters.items():
        if value:
            filter_clauses.append({"term": {field: value}})

    if is_anomaly is not None:
        filter_clauses.append({"term": {"is_anomaly": is_anomaly}})

    # Full-text search
    if search:
        must_clauses.append({
            "multi_match": {
                "query": search,
                "fields": ["message", "raw", "username", "hostname"],
                "type": "best_fields",
            }
        })

    query = {
        "bool": {
            "must": must_clauses if must_clauses else [{"match_all": {}}],
            "filter": filter_clauses,
        }
    }

    from_idx = (page - 1) * page_size
    sort_direction = sort_order if sort_order in ["asc", "desc"] else "desc"
    safe_sort_field = sort_field if sort_field in ["timestamp", "severity", "event_type", "ingested_at"] else "timestamp"

    try:
        response = await es.search(
            index=settings.ES_LOG_INDEX,
            query=query,
            from_=from_idx,
            size=page_size,
            sort=[{safe_sort_field: {"order": sort_direction}}],
        )

        hits = response["hits"]["hits"]
        total = response["hits"]["total"]["value"]
        took_ms = response.get("took", 0)

        logs = []
        for hit in hits:
            doc = hit["_source"]
            doc["id"] = hit["_id"]
            logs.append(doc)

        return LogQueryResponse(total=total, logs=logs, took_ms=took_ms)
    except Exception as e:
        logger.error(f"Log query error: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/ingest")
async def ingest_log(
    payload: dict,
    current_user: User = Depends(get_current_user),
):
    """Ingest a single log entry via API"""
    try:
        raw = payload.get("raw", "")
        log = parse_log_line(raw, LogSource.API) if raw else NormalizedLog(
            timestamp=datetime.now(timezone.utc),
            message=payload.get("message", ""),
            event_type=payload.get("event_type", "unknown"),
            severity=payload.get("severity", "info"),
            source_ip=payload.get("source_ip"),
            log_source=LogSource.API,
        )
        await enqueue_log(log.model_dump(mode="json"))
        return {"status": "queued", "id": log.id}
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))


@router.post("/ingest/file")
async def ingest_file(
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
):
    """Ingest a log file"""
    content = await file.read()
    lines = content.decode("utf-8", errors="replace").splitlines()

    count = 0
    for line in lines:
        log = parse_log_line(line, LogSource.FILE)
        if log:
            await enqueue_log(log.model_dump(mode="json"))
            count += 1

    return {"status": "queued", "count": count, "filename": file.filename}


@router.get("/{log_id}")
async def get_log(log_id: str, current_user: User = Depends(get_current_user)):
    """Get a single log entry by ID"""
    try:
        es = get_es()
        response = await es.get(index=settings.ES_LOG_INDEX, id=log_id)
        doc = response["_source"]
        doc["id"] = response["_id"]
        return doc
    except Exception as e:
        raise HTTPException(status_code=404, detail="Log not found")
