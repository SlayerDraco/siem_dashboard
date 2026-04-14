"""
WebSocket router - Real-time log and alert streaming
"""
import asyncio
import json
import logging
from fastapi import APIRouter, WebSocket, WebSocketDisconnect
from core.redis import get_redis
from core.config import settings

logger = logging.getLogger(__name__)
router = APIRouter()


class ConnectionManager:
    """Manages active WebSocket connections"""

    def __init__(self):
        self.active_connections: list[WebSocket] = []

    async def connect(self, websocket: WebSocket):
        await websocket.accept()
        self.active_connections.append(websocket)
        logger.info(f"WS connected. Total: {len(self.active_connections)}")

    def disconnect(self, websocket: WebSocket):
        if websocket in self.active_connections:
            self.active_connections.remove(websocket)
        logger.info(f"WS disconnected. Total: {len(self.active_connections)}")

    async def broadcast(self, message: dict):
        dead = []
        for ws in self.active_connections:
            try:
                await ws.send_json(message)
            except Exception:
                dead.append(ws)
        for ws in dead:
            self.disconnect(ws)


manager = ConnectionManager()


@router.websocket("/events")
async def websocket_events(websocket: WebSocket):
    """Stream real-time log events to connected clients"""
    await manager.connect(websocket)
    redis = get_redis()

    try:
        # Subscribe to alert channel
        pubsub = redis.pubsub()
        await pubsub.subscribe(settings.REDIS_ALERT_CHANNEL)

        # Send initial connection message
        await websocket.send_json({
            "type": "connected",
            "message": "Connected to SIEM event stream"
        })

        while True:
            # Break if client disconnected
            if websocket.client_state.name != "CONNECTED":
                break

            try:
                # Check for alerts from pub/sub
                message = await pubsub.get_message(ignore_subscribe_messages=True, timeout=0.05)
                if message and message.get("data"):
                    try:
                        alert_data = json.loads(message["data"])
                        await websocket.send_json({
                            "type": "alert",
                            "data": alert_data
                        })
                    except Exception as e:
                        logger.error(f"WS send error: {e}")

                # Ping to keep connection alive
                await websocket.send_json({"type": "ping"})

            except WebSocketDisconnect:
                break
            except Exception as e:
                logger.error(f"WebSocket error: {e}")

            await asyncio.sleep(1)

    finally:
        manager.disconnect(websocket)
        try:
            await pubsub.unsubscribe(settings.REDIS_ALERT_CHANNEL)
            await pubsub.close()
        except Exception:
            pass


@router.websocket("/logs/stream")
async def websocket_log_stream(websocket: WebSocket):
    """Stream recent logs in real-time"""
    await manager.connect(websocket)

    from core.elasticsearch import get_es
    from datetime import datetime, timezone

    last_check = datetime.now(timezone.utc)

    try:
        await websocket.send_json({"type": "connected", "message": "Connected to log stream"})

        while True:
            # Break if client disconnected
            if websocket.client_state.name != "CONNECTED":
                break

            try:
                es = get_es()
                now = datetime.now(timezone.utc)

                response = await es.search(
                    index=settings.ES_LOG_INDEX,
                    query={"range": {"ingested_at": {"gte": last_check.isoformat()}}},
                    size=20,
                    sort=[{"ingested_at": {"order": "asc"}}],
                )

                hits = response["hits"]["hits"]
                if hits:
                    for hit in hits:
                        if websocket.client_state.name != "CONNECTED":
                            break

                        doc = hit["_source"]
                        doc["id"] = hit["_id"]

                        try:
                            await websocket.send_json({"type": "log", "data": doc})
                        except Exception:
                            break

                    last_check = now

            except WebSocketDisconnect:
                break
            except Exception as e:
                logger.error(f"Log stream error: {e}")

            await asyncio.sleep(2)

    finally:
        manager.disconnect(websocket)