"""Alerts API - CRUD for security alerts"""
import logging
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel

from core.config import settings
from core.elasticsearch import get_es
from core.security import get_current_user, User
from alerting.manager import AlertManager

logger = logging.getLogger(__name__)
router = APIRouter()

alert_manager = AlertManager()


class AlertUpdateRequest(BaseModel):
    status: Optional[str] = None
    assignee: Optional[str] = None
    notes: Optional[str] = None


@router.get("/")
async def list_alerts(
    status: Optional[str] = Query(None),
    severity: Optional[str] = Query(None),
    rule_id: Optional[str] = Query(None),
    page: int = Query(1, ge=1),
    page_size: int = Query(25, ge=1, le=200),
    current_user: User = Depends(get_current_user),
):
    """List security alerts with filters"""
    es = get_es()
    filter_clauses = []

    if status:
        filter_clauses.append({"term": {"status": status}})
    if severity:
        filter_clauses.append({"term": {"severity": severity}})
    if rule_id:
        filter_clauses.append({"term": {"rule_id": rule_id}})

    query = {"bool": {"filter": filter_clauses}} if filter_clauses else {"match_all": {}}

    try:
        response = await es.search(
            index=settings.ES_ALERT_INDEX,
            query=query,
            from_=(page - 1) * page_size,
            size=page_size,
            sort=[{"created_at": {"order": "desc"}}],
        )
        hits = response["hits"]["hits"]
        total = response["hits"]["total"]["value"]

        alerts = []
        for hit in hits:
            doc = hit["_source"]
            doc["id"] = hit["_id"]
            alerts.append(doc)

        return {"total": total, "alerts": alerts}
    except Exception as e:
        logger.error(f"Alert list error: {e}")
        return {"total": 0, "alerts": []}


@router.get("/stats")
async def alert_stats(current_user: User = Depends(get_current_user)):
    """Get alert statistics by severity and status"""
    try:
        es = get_es()
        response = await es.search(
            index=settings.ES_ALERT_INDEX,
            size=0,
            aggs={
                "by_severity": {"terms": {"field": "severity", "size": 10}},
                "by_status": {"terms": {"field": "status", "size": 10}},
                "over_time": {
                    "date_histogram": {
                        "field": "created_at",
                        "calendar_interval": "hour",
                        "min_doc_count": 0,
                    }
                },
            }
        )
        aggs = response.get("aggregations", {})
        return {
            "by_severity": {b["key"]: b["doc_count"] for b in aggs.get("by_severity", {}).get("buckets", [])},
            "by_status": {b["key"]: b["doc_count"] for b in aggs.get("by_status", {}).get("buckets", [])},
            "over_time": [
                {"time": b["key_as_string"], "count": b["doc_count"]}
                for b in aggs.get("over_time", {}).get("buckets", [])
            ],
            "total": response["hits"]["total"]["value"],
        }
    except Exception as e:
        logger.error(f"Alert stats error: {e}")
        return {"by_severity": {}, "by_status": {}, "over_time": [], "total": 0}


@router.get("/{alert_id}")
async def get_alert(alert_id: str, current_user: User = Depends(get_current_user)):
    try:
        es = get_es()
        response = await es.get(index=settings.ES_ALERT_INDEX, id=alert_id)
        doc = response["_source"]
        doc["id"] = response["_id"]
        return doc
    except Exception:
        raise HTTPException(status_code=404, detail="Alert not found")


@router.patch("/{alert_id}")
async def update_alert(
    alert_id: str,
    request: AlertUpdateRequest,
    current_user: User = Depends(get_current_user),
):
    """Update alert status, assignee, or notes"""
    await alert_manager.update_alert_status(
        alert_id,
        status=request.status,
        assignee=request.assignee,
        notes=request.notes,
    )
    return {"status": "updated"}
