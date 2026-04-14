"""
Syslog Receiver - UDP and TCP listeners
Receives syslog messages and pushes to Redis queue
"""
import asyncio
import logging
from datetime import datetime, timezone
from core.config import settings
from core.redis import enqueue_log
from ingestion.parser import parse_log_line
from models.log import LogSource

logger = logging.getLogger(__name__)


class SyslogUDPProtocol(asyncio.DatagramProtocol):
    """UDP Syslog receiver"""

    def connection_made(self, transport):
        self.transport = transport
        logger.info(f"UDP Syslog listener started on {settings.SYSLOG_UDP_HOST}:{settings.SYSLOG_UDP_PORT}")

    def datagram_received(self, data: bytes, addr: tuple):
        asyncio.create_task(self._process(data, addr))

    async def _process(self, data: bytes, addr: tuple):
        try:
            raw = data.decode("utf-8", errors="replace").strip()
            log = parse_log_line(raw, LogSource.SYSLOG)
            if log:
                if not log.source_ip:
                    log.source_ip = addr[0]
                await enqueue_log(log.model_dump(mode="json"))
        except Exception as e:
            logger.error(f"Error processing UDP syslog: {e}")

    def error_received(self, exc):
        logger.error(f"UDP Syslog error: {exc}")


class SyslogTCPProtocol(asyncio.Protocol):
    """TCP Syslog receiver"""

    def __init__(self):
        self.buffer = b""
        self.peername = None

    def connection_made(self, transport):
        self.transport = transport
        self.peername = transport.get_extra_info("peername")

    def data_received(self, data: bytes):
        self.buffer += data
        while b"\n" in self.buffer:
            line, self.buffer = self.buffer.split(b"\n", 1)
            asyncio.create_task(self._process(line))

    async def _process(self, data: bytes):
        try:
            raw = data.decode("utf-8", errors="replace").strip()
            if not raw:
                return
            log = parse_log_line(raw, LogSource.SYSLOG)
            if log:
                if not log.source_ip and self.peername:
                    log.source_ip = self.peername[0]
                await enqueue_log(log.model_dump(mode="json"))
        except Exception as e:
            logger.error(f"Error processing TCP syslog: {e}")

    def connection_lost(self, exc):
        pass


async def start_syslog_listeners():
    """Start both UDP and TCP syslog listeners"""
    loop = asyncio.get_event_loop()

    # UDP listener
    try:
        await loop.create_datagram_endpoint(
            SyslogUDPProtocol,
            local_addr=(settings.SYSLOG_UDP_HOST, settings.SYSLOG_UDP_PORT),
        )
        logger.info(f"UDP Syslog listener on port {settings.SYSLOG_UDP_PORT}")
    except Exception as e:
        logger.warning(f"Could not start UDP syslog: {e}")

    # TCP listener
    try:
        server = await loop.create_server(
            SyslogTCPProtocol,
            settings.SYSLOG_TCP_HOST,
            settings.SYSLOG_TCP_PORT,
        )
        logger.info(f"TCP Syslog listener on port {settings.SYSLOG_TCP_PORT}")
    except Exception as e:
        logger.warning(f"Could not start TCP syslog: {e}")


async def ingest_log_file(filepath: str, source: LogSource = LogSource.FILE):
    """Ingest a log file line by line"""
    try:
        with open(filepath, "r", errors="replace") as f:
            count = 0
            for line in f:
                log = parse_log_line(line, source)
                if log:
                    await enqueue_log(log.model_dump(mode="json"))
                    count += 1
        logger.info(f"Ingested {count} log entries from {filepath}")
        return count
    except Exception as e:
        logger.error(f"Error ingesting file {filepath}: {e}")
        return 0
