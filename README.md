<div align="center">

# 🛡️ SIEM Platform

### A Mini Enterprise Security Information & Event Management System

[![Python](https://img.shields.io/badge/Python-3.12-3776AB?style=flat-square&logo=python&logoColor=white)](https://python.org)
[![FastAPI](https://img.shields.io/badge/FastAPI-0.115-009688?style=flat-square&logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com)
[![Next.js](https://img.shields.io/badge/Next.js-14-000000?style=flat-square&logo=next.js&logoColor=white)](https://nextjs.org)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.6-3178C6?style=flat-square&logo=typescript&logoColor=white)](https://typescriptlang.org)
[![Elasticsearch](https://img.shields.io/badge/Elasticsearch-8.15-005571?style=flat-square&logo=elasticsearch&logoColor=white)](https://elastic.co)
[![Redis](https://img.shields.io/badge/Redis-7-DC382D?style=flat-square&logo=redis&logoColor=white)](https://redis.io)
[![TailwindCSS](https://img.shields.io/badge/TailwindCSS-3.4-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white)](https://tailwindcss.com)

A production-quality, locally runnable SIEM platform built for security operations. Ingest logs from multiple sources, detect threats in real-time using YAML-based detection rules, enrich events with GeoIP and threat intelligence, detect statistical anomalies, and investigate incidents through a full SOC dashboard.

[Features](#-features) · [Architecture](#-architecture) · [Quick Start](#-quick-start) · [Configuration](#-configuration) · [API Reference](#-api-reference) · [Detection Rules](#-detection-rules)

</div>

---

## 📸 Screenshots

> The SOC dashboard running locally with simulated attack traffic

**Dashboard** — Live stats, event timeline, GeoIP attack map, top offending IPs
```
┌─────────────────────────────────────────────────────────────────────────┐
│  🛡️ SIEM Platform          Dashboard  Alerts  Events  Search  Simulation │
├──────────┬──────────┬──────────┬──────────────────────────────────────── │
│ Events   │ Open     │ Unique   │ Anomalies                               │
│ 48,291   │ Alerts:7 │ IPs: 342 │ 12                                      │
├──────────┴──────────┴──────────┴──────────────────────────────────────── │
│  Event Timeline (24h)              │  Event Types                        │
│  ████▄▄▄▄███████████▄▄▄██████      │  Auth Failure    ████████ 1,204     │
│                                    │  HTTP Request    ██████   892       │
├────────────────────────────────────┼──────────────────────────────────── │
│  Attack Origins (GeoIP)            │  Top Source IPs                     │
│  🔴 RU  🔴 CN  🔴 NL  🔴 US        │  185.220.101.42  MALICIOUS  342     │
└─────────────────────────────────────────────────────────────────────────┘
```

---

## ✨ Features

### 🔄 Log Ingestion Pipeline
- **UDP Syslog** receiver (port 5514) — drop-in replacement for rsyslog forwarding
- **TCP Syslog** receiver (port 5515) — reliable delivery with connection tracking
- **File ingestion** — upload log files directly through the UI or API
- **API ingestion** — POST raw or structured log entries programmatically
- **Multi-format parsing** — automatic detection and normalization of:
  - Linux auth logs (`/var/log/auth.log`) — SSH failures, sudo, PAM
  - Apache/Nginx combined access logs
  - iptables/firewall logs (DROP, BLOCK, ACCEPT)
  - Generic syslog (RFC 3164)
- **Unified schema** — all sources normalize to: `timestamp`, `source_ip`, `destination_ip`, `username`, `hostname`, `event_type`, `severity`, `message`, `geo`, `threat_intel`

### 🔍 Backend Processing (FastAPI)
- Async Redis queue consumer with configurable batch sizes
- Full enrichment pipeline per log event
- Elasticsearch bulk indexing with optimized mappings
- REST API with JWT authentication
- Role-based access control (`admin` / `analyst`)
- WebSocket endpoints for real-time streaming

### 📋 Rule Engine
- **YAML-based rules** — Sigma-inspired syntax, no vendor lock-in
- **Three rule types:**
  - `simple` — single-event field matching
  - `threshold` — N events in sliding time window, grouped by field
  - `sequence` — ordered event chains (e.g. "3 failures then 1 success")
- **Correlation** across IP, username, hostname
- Hot-loadable — drop new `.yml` files in `infra/rules/` without restarting

### 🗺️ MITRE ATT&CK Mapping
Every detection rule maps to one or more ATT&CK techniques:

| Rule | Technique(s) |
|------|-------------|
| SSH Brute Force | T1110, T1110.001 |
| Brute Force → Login Success | T1110, T1078 |
| Web Application Attack | T1190 |
| Privilege Escalation (sudo) | T1548.003 |
| Network Port Scan | T1046 |
| Known Malicious IP | T1071 |

### 🌍 Enrichment Layer
- **GeoIP** — MaxMind GeoLite2 local database lookup with realistic mock fallback
- **Threat Intelligence** — local IP blacklist (Tor exit nodes, known malicious ranges) + optional AbuseIPDB API integration
- **Caching** — Redis-backed with configurable TTL (24h for geo, 1h for threat intel)

### 📈 Anomaly Detection
- **Z-score detection** — per-source-IP sliding window, flags IPs with event rates significantly above population mean
- **Spike detection** — compares recent 5-minute rate against historical baseline, triggers at configurable multiplier
- **Per-event-type baselines** — independent statistical models for each event type
- Anomalous events tagged with `is_anomaly: true` and `anomaly_score` for search/filter

### 🚨 Alerting System
- **Alert deduplication** — grouping key prevents flooding from same source in short windows
- **Severity levels** — `critical`, `high`, `medium`, `low`
- **Status lifecycle** — `open` → `investigating` → `resolved` / `false_positive`
- **Real-time delivery** — Redis pub/sub → WebSocket broadcast to all connected SOC analysts
- **Alert management** — assign to analyst, add notes, update status via UI or API

### 🎭 Log Replay / Simulation Engine
Built-in attack simulator for testing detection rules and demonstrating capabilities:

| Scenario | What it generates |
|----------|-------------------|
| `ssh_brute_force` | 5–20 SSH failures, optionally followed by a success |
| `web_attack` | SQL injection, XSS, path traversal, scanner requests |
| `port_scan` | 20–100 rapid firewall blocks across sequential ports |
| `privilege_escalation` | Brute force + successful login + sudo command |
| `normal_traffic` | Baseline benign HTTP requests |
| `full_attack_chain` | All of the above in sequence — full kill chain |

### 🖥️ SOC Dashboard (Next.js)
- **Live Event Feed** — real-time WebSocket log stream, pauseable, auto-scrolling
- **Alert Panel** — live WebSocket alerts with severity filter and one-click triage
- **Dashboard** — stat cards, event timeline chart, event-type breakdown, GeoIP attack map, top-IPs table
- **Alerts page** — full alert list with split-panel detail view, status management
- **Investigation Workspace** — pivot by IP / username / hostname, timeline chart, related entity graph
- **Search** — full-text + field filters, time range, saved searches
- **Simulation** — run attack scenarios from the UI with real-time execution log

---

## 🏗️ Architecture

```
┌─────────────────────────────────────────────────────────────────────────┐
│                    SOC Dashboard  (Next.js 14 + TypeScript)             │
│                                                                         │
│   /dashboard    /alerts    /events    /search    /investigation         │
│   /simulation                                                           │
└────────────────────────────┬────────────────────────────────────────────┘
                             │  REST API (JWT)  +  WebSocket
                             │
┌────────────────────────────▼────────────────────────────────────────────┐
│                        FastAPI Backend                                  │
│                                                                         │
│  ┌─────────┐  ┌─────────┐  ┌────────┐  ┌────────┐  ┌────────────────┐ │
│  │ Auth API│  │ Logs API│  │Alerts  │  │ Stats  │  │ Search/Pivot   │ │
│  │  (JWT)  │  │ (CRUD)  │  │  API   │  │  API   │  │      API       │ │
│  └─────────┘  └─────────┘  └────────┘  └────────┘  └────────────────┘ │
│                                                                         │
│  ┌──────────────────────────────────────────────────────────────────┐  │
│  │                    Log Processing Worker                          │  │
│  │                                                                   │  │
│  │  Redis Queue → Parse/Normalize → GeoIP → Threat Intel            │  │
│  │             → Rule Engine → Anomaly Detection → Alert Manager    │  │
│  │             → Elasticsearch Bulk Index                           │  │
│  └──────────────────────────────────────────────────────────────────┘  │
│                                                                         │
│  ┌──────────────────┐      ┌────────────────────────────────────────┐  │
│  │  Syslog Listener │      │          WebSocket Hub                 │  │
│  │  UDP :5514       │      │  /ws/events  /ws/logs/stream           │  │
│  │  TCP :5515       │      │  (Redis pub/sub → broadcast)           │  │
│  └──────────────────┘      └────────────────────────────────────────┘  │
└──────────┬──────────────────────────────────────┬───────────────────────┘
           │                                      │
    ┌──────▼──────┐                      ┌────────▼──────────┐
    │    Redis    │                      │   Elasticsearch   │
    │             │                      │                   │
    │ Log Queue   │                      │  siem-logs index  │
    │ Alert PubSub│                      │  siem-alerts index│
    │ Cache (geo, │                      │  Optimized        │
    │ threat intel│                      │  mappings + sort  │
    └─────────────┘                      └───────────────────┘

  ┌────────────────────────────────────────────────────────────────────┐
  │  Log Sources                                                        │
  │  /var/log/auth.log  →  Syslog UDP/TCP  →  File Upload  →  API POST │
  └────────────────────────────────────────────────────────────────────┘
```

### Data Flow

```
Raw Log Text
     │
     ▼
┌─────────────┐     ┌───────────────┐     ┌──────────────────┐
│   Parser    │────▶│  Redis Queue  │────▶│  Worker Consumes │
│  (Regex)    │     │  (async FIFO) │     │  in batches      │
└─────────────┘     └───────────────┘     └────────┬─────────┘
                                                   │
                    ┌──────────────────────────────▼──────────────────────────────┐
                    │                   Enrichment Pipeline                        │
                    │                                                              │
                    │  ┌──────────┐  ┌─────────────┐  ┌───────────────────────┐  │
                    │  │  GeoIP   │  │ Threat Intel │  │    Rule Engine        │  │
                    │  │ (local   │  │ (blacklist + │  │  (YAML rules:         │  │
                    │  │  MMDB)   │  │  API cache)  │  │   simple/threshold/   │  │
                    │  └──────────┘  └─────────────┘  │   sequence)           │  │
                    │                                  └───────────────────────┘  │
                    │  ┌────────────────────────────────────────────────────────┐ │
                    │  │            Anomaly Detector                            │ │
                    │  │   Z-score (per-IP rate) + Spike (vs. baseline)        │ │
                    │  └────────────────────────────────────────────────────────┘ │
                    └──────────────────────────────┬───────────────────────────────┘
                                                   │
                    ┌──────────────────────────────▼──────────────────────────────┐
                    │              Elasticsearch Bulk Index                        │
                    │              + Alert Manager (dedup + pub/sub)              │
                    └─────────────────────────────────────────────────────────────┘
```

---

## 🚀 Quick Start

### Prerequisites

Install these on your machine before starting:

| Requirement | Version | Download |
|-------------|---------|----------|
| Python | 3.11 or 3.12 | [python.org](https://python.org/downloads) |
| Node.js | 20 LTS | [nodejs.org](https://nodejs.org) |
| Elasticsearch | 8.x | [elastic.co/downloads](https://elastic.co/downloads/elasticsearch) |
| Redis | 7.x | [redis.io/download](https://redis.io/download) |

> **Note:** Elasticsearch and Redis must be running before you start the backend. No Docker needed — just download and run them directly.

### 1. Clone the repository

```bash
git clone https://github.com/yourusername/siem-platform.git
cd siem-platform
```

### 2. Start Elasticsearch

Download from [elastic.co/downloads/elasticsearch](https://elastic.co/downloads/elasticsearch), extract, and run:

```bash
# Mac/Linux
./bin/elasticsearch

# Windows
bin\elasticsearch.bat
```

Wait ~30 seconds, then verify: open `http://localhost:9200` — you should see version JSON.

### 3. Start Redis

```bash
# Mac (Homebrew)
brew install redis && brew services start redis

# Linux
sudo apt install redis-server && sudo systemctl start redis

# Windows — download from https://github.com/microsoftarchive/redis/releases
redis-server.exe
```

Verify: `redis-cli ping` should return `PONG`

### 4. Set up the backend

```bash
cd backend

# Create and activate virtual environment
python -m venv venv
source venv/bin/activate        # Mac/Linux
venv\Scripts\activate.bat       # Windows

# Install dependencies
pip install -r requirements.txt

# Create config file
cp .env.example .env
```

Edit `.env` — the minimum required change:
```env
SECRET_KEY=replace-this-with-any-long-random-string
```

Start the backend:
```bash
uvicorn main:app --reload --host 0.0.0.0 --port 8000
```

### 5. Set up the frontend

```bash
cd frontend

# Install dependencies
npm install

# Create config file
cp .env.local.example .env.local

# Start development server
npm run dev
```

### 6. Open the app

Navigate to **[http://localhost:3000](http://localhost:3000)**

Login with:
- `admin` / `admin123` — full access
- `analyst` / `analyst123` — read-only + alert management

### 7. Generate test data

The dashboard starts empty. Go to **Simulation → Launch Full Chain** to populate it with realistic attack logs. Alerts and events will appear within a few seconds.

---

## 📁 Project Structure

```
siem-platform/
│
├── backend/                          # Python FastAPI application
│   ├── main.py                       # App entry point, lifespan manager
│   ├── requirements.txt              # Python dependencies
│   ├── .env.example                  # Environment variable template
│   │
│   ├── api/                          # HTTP route handlers
│   │   ├── auth.py                   # POST /api/auth/login, GET /api/auth/me
│   │   ├── logs.py                   # GET/POST /api/logs/ (query + ingest)
│   │   ├── alerts.py                 # GET/PATCH /api/alerts/
│   │   ├── stats.py                  # GET /api/stats/* (dashboard data)
│   │   ├── search.py                 # POST /api/search/, pivot, saved searches
│   │   ├── simulation.py             # POST /api/simulation/run
│   │   └── websocket.py              # WS /ws/events, /ws/logs/stream
│   │
│   ├── core/                         # Infrastructure layer
│   │   ├── config.py                 # Pydantic settings (reads .env)
│   │   ├── elasticsearch.py          # ES client + index creation/mapping
│   │   ├── redis.py                  # Redis client, queue helpers, cache
│   │   └── security.py              # JWT creation/validation, user store
│   │
│   ├── models/
│   │   └── log.py                    # NormalizedLog, Alert Pydantic models
│   │
│   ├── ingestion/
│   │   ├── parser.py                 # Regex parsers for all log formats
│   │   └── syslog.py                 # Async UDP + TCP syslog listeners
│   │
│   ├── processing/
│   │   └── worker.py                 # Redis consumer → enrichment → ES
│   │
│   ├── rules/
│   │   └── engine.py                 # YAML rule loader + evaluator
│   │
│   ├── enrichment/
│   │   ├── geoip.py                  # MaxMind GeoLite2 + mock fallback
│   │   └── threat_intel.py           # Blacklist + AbuseIPDB integration
│   │
│   ├── detection/
│   │   └── anomaly.py                # Z-score + spike detection
│   │
│   ├── alerting/
│   │   └── manager.py                # Alert creation, dedup, pub/sub
│   │
│   └── simulation/
│       └── engine.py                 # Attack scenario generators
│
├── frontend/                         # Next.js 14 TypeScript application
│   ├── package.json
│   ├── next.config.js
│   ├── tailwind.config.js
│   ├── tsconfig.json
│   ├── .env.local.example
│   │
│   └── src/
│       ├── app/                      # Next.js App Router pages
│       │   ├── layout.tsx            # Root layout + Google Fonts
│       │   ├── page.tsx              # / → redirect to /dashboard
│       │   ├── globals.css           # Global styles, CSS variables
│       │   ├── login/page.tsx        # Login with terminal boot animation
│       │   ├── dashboard/page.tsx    # Main SOC dashboard
│       │   ├── alerts/page.tsx       # Alert management
│       │   ├── events/page.tsx       # Live event stream
│       │   ├── investigation/page.tsx # Pivot investigation workspace
│       │   ├── search/page.tsx       # Log search + saved searches
│       │   └── simulation/page.tsx   # Attack simulator controls
│       │
│       ├── components/
│       │   ├── alerts/AlertPanel.tsx         # Real-time alert feed widget
│       │   ├── charts/TimelineChart.tsx      # Recharts area chart
│       │   ├── charts/EventTypeChart.tsx     # Donut + legend chart
│       │   ├── charts/GeoMap.tsx             # SVG world attack map
│       │   ├── dashboard/Sidebar.tsx         # Navigation sidebar
│       │   ├── dashboard/StatCard.tsx        # Metric card component
│       │   ├── dashboard/SeverityBadge.tsx   # Colored severity pill
│       │   └── feed/LiveEventFeed.tsx        # WebSocket log stream table
│       │
│       ├── lib/
│       │   ├── api.ts                # Axios client + all API call functions
│       │   └── utils.ts              # Color maps, formatters, helpers
│       │
│       ├── store/
│       │   └── auth.ts               # Zustand auth store + localStorage
│       │
│       └── types/
│           └── index.ts              # TypeScript interfaces for all models
│
└── infra/
    ├── docker-compose.yml            # Optional: full stack via Docker
    └── rules/                        # Detection rule definitions
        ├── ssh_brute_force.yml
        ├── web_attacks.yml
        ├── privilege_escalation.yml
        └── threat_intel.yml
```

---

## ⚙️ Configuration

### Backend `.env`

| Variable | Default | Description |
|----------|---------|-------------|
| `SECRET_KEY` | *(required)* | JWT signing secret — set to any long random string |
| `ES_HOST` | `http://localhost:9200` | Elasticsearch URL |
| `ES_USERNAME` | `elastic` | Elasticsearch username |
| `ES_PASSWORD` | *(empty)* | Elasticsearch password (if security enabled) |
| `ES_LOG_INDEX` | `siem-logs` | Index name for log events |
| `ES_ALERT_INDEX` | `siem-alerts` | Index name for alerts |
| `REDIS_HOST` | `localhost` | Redis host |
| `REDIS_PORT` | `6379` | Redis port |
| `SYSLOG_UDP_PORT` | `5514` | UDP syslog listener port |
| `SYSLOG_TCP_PORT` | `5515` | TCP syslog listener port |
| `GEOIP_DB_PATH` | `../infra/geoip/GeoLite2-City.mmdb` | Path to MaxMind database |
| `THREAT_INTEL_API_KEY` | *(empty)* | AbuseIPDB API key (optional) |
| `ZSCORE_THRESHOLD` | `3.0` | Z-score cutoff for anomaly flagging |
| `WORKER_BATCH_SIZE` | `100` | Logs processed per batch |

### Frontend `.env.local`

| Variable | Default | Description |
|----------|---------|-------------|
| `NEXT_PUBLIC_API_URL` | `http://localhost:8000` | Backend API base URL |
| `NEXT_PUBLIC_WS_URL` | `ws://localhost:8000` | WebSocket base URL |

---

## 🔌 API Reference

Full interactive documentation available at **[http://localhost:8000/docs](http://localhost:8000/docs)** (Swagger UI) when running locally.

### Authentication

```http
POST /api/auth/login
Content-Type: application/json

{ "username": "admin", "password": "admin123" }
```

Returns a JWT token. Include it in all subsequent requests:
```http
Authorization: Bearer <token>
```

### Core Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| `POST` | `/api/auth/login` | Get JWT token |
| `GET` | `/api/auth/me` | Current user info |
| `GET` | `/api/logs/` | Query logs (filters: `source_ip`, `event_type`, `severity`, `start`, `end`, `search`, etc.) |
| `POST` | `/api/logs/ingest` | Ingest a single log |
| `POST` | `/api/logs/ingest/file` | Upload a log file |
| `GET` | `/api/alerts/` | List alerts (filters: `status`, `severity`) |
| `PATCH` | `/api/alerts/{id}` | Update alert status/assignee/notes |
| `GET` | `/api/stats/overview` | Dashboard summary stats |
| `GET` | `/api/stats/timeline` | Event timeline buckets |
| `GET` | `/api/stats/geo` | GeoIP country breakdown |
| `GET` | `/api/stats/top-ips` | Top source IPs by event count |
| `GET` | `/api/stats/mitre` | MITRE ATT&CK coverage |
| `GET` | `/api/search/pivot` | Investigation pivot (IP/user/host) |
| `POST` | `/api/search/saved` | Save a search query |
| `GET` | `/api/search/saved` | List saved searches |
| `POST` | `/api/simulation/run` | Run a named attack scenario |
| `POST` | `/api/simulation/full-attack` | Run full kill chain |
| `WS` | `/ws/events` | Real-time alert stream |
| `WS` | `/ws/logs/stream` | Real-time log stream |

### Example: Query logs

```bash
curl -H "Authorization: Bearer <token>" \
  "http://localhost:8000/api/logs/?event_type=auth_failure&severity=high&page_size=20"
```

### Example: Trigger simulation

```bash
curl -X POST \
  -H "Authorization: Bearer <token>" \
  -H "Content-Type: application/json" \
  -d '{"scenario": "ssh_brute_force", "attacker_ip": "185.220.101.42"}' \
  http://localhost:8000/api/simulation/run
```

---

## 🎯 Detection Rules

Rules live in `infra/rules/` as YAML files. The engine loads them at startup. To add a rule, drop a new `.yml` file and restart the backend.

### Rule Types

**Simple** — match a single event on field values:
```yaml
id: web_application_attack
name: Web Application Attack Detected
severity: high
mitre_techniques:
  - T1190
type: simple
conditions:
  event_type: http_attack
```

**Threshold** — N events within a sliding time window:
```yaml
id: ssh_brute_force
name: SSH Brute Force Attack
severity: high
mitre_techniques:
  - T1110
  - T1110.001
type: threshold
conditions:
  event_type: auth_failure
  destination_port: 22
threshold:
  count: 5
  window_seconds: 300
  group_by: source_ip       # Track per source IP
```

**Sequence** — ordered chain of events:
```yaml
id: brute_force_then_success
name: Brute Force Succeeded
severity: critical
mitre_techniques:
  - T1110
  - T1078
type: sequence
sequence:
  - event_type: auth_failure
    count: 3                  # 3 failures...
  - event_type: auth_success  # ...followed by success
window_seconds: 600
group_by: source_ip
```

### Supported Condition Fields

`event_type`, `severity`, `source_ip`, `destination_ip`, `destination_port`, `username`, `hostname`, `log_source`, `threat_intel.is_malicious`

---

## 🗺️ Sending Real Logs

### Via syslog (any Linux server)

Add to `/etc/rsyslog.conf`:
```
*.* @your-siem-ip:5514    # UDP
*.* @@your-siem-ip:5515   # TCP (reliable)
```

Or send a one-off test:
```bash
logger -n localhost -P 5514 \
  "Dec 15 10:23:45 server sshd[1234]: Failed password for root from 185.220.101.42 port 54321 ssh2"
```

### Via file upload

```bash
curl -X POST \
  -H "Authorization: Bearer <token>" \
  -F "file=@/var/log/auth.log" \
  http://localhost:8000/api/logs/ingest/file
```

### Supported log format examples

```
# SSH auth failure (Linux /var/log/auth.log)
Dec 15 10:23:45 server sshd[1234]: Failed password for root from 1.2.3.4 port 22 ssh2

# Apache/Nginx combined log
1.2.3.4 - - [15/Dec/2024:10:00:00 +0000] "GET /etc/passwd HTTP/1.1" 404 0 "-" "scanner/1.0"

# iptables firewall
Dec 15 10:23:45 fw01 kernel: DROP IN=eth0 SRC=1.2.3.4 DST=10.0.0.1 SPT=1234 DPT=22

# sudo / privilege escalation
Dec 15 10:25:00 server sudo: root : COMMAND=/bin/bash
```

---

## 🔧 Adding GeoIP (Optional)

For real country/city lookups instead of mock data:

1. Sign up free at [maxmind.com](https://www.maxmind.com/en/geolite2/signup)
2. Download **GeoLite2-City.mmdb**
3. Place it at `infra/geoip/GeoLite2-City.mmdb` (create the folder)
4. Set in `backend/.env`:
   ```env
   GEOIP_DB_PATH=../infra/geoip/GeoLite2-City.mmdb
   ```
5. Install the Python library: `pip install geoip2`

Without the file, the app automatically uses realistic mock geo data so everything still works.

---

## 🔐 Security Notes

This project is designed for **local/internal use and learning**. Before deploying anywhere:

1. **Change all passwords** — edit `SECRET_KEY` in `.env` and user passwords in `backend/core/security.py`
2. **Enable Elasticsearch security** — set `xpack.security.enabled: true` and configure TLS
3. **Put behind a reverse proxy** (nginx/Caddy) with HTTPS if exposing externally
4. **Use a real database** for users — the current implementation uses an in-memory dict
5. **Restrict CORS** — update `CORS_ORIGINS` in `.env` to your actual domain

---

## 🧰 Tech Stack

### Backend
| Library | Version | Purpose |
|---------|---------|---------|
| FastAPI | 0.115 | Async web framework |
| Uvicorn | 0.30 | ASGI server |
| Elasticsearch | 8.15 | Async ES client |
| Redis | 5.1 | Async Redis client |
| Pydantic | 2.9 | Data validation + settings |
| PyJWT | 2.9 | JWT token handling |
| Passlib | 1.7 | Password hashing (bcrypt) |
| PyYAML | 6.0 | Detection rule parsing |
| HTTPX | 0.27 | Async HTTP for threat intel API |
| GeoIP2 | 4.8 | MaxMind database reader |

### Frontend
| Library | Version | Purpose |
|---------|---------|---------|
| Next.js | 14 | React framework (App Router) |
| TypeScript | 5.6 | Type safety |
| TailwindCSS | 3.4 | Utility-first CSS |
| Recharts | 2.12 | Charts (timeline, donut) |
| Zustand | 5.0 | Auth state management |
| Axios | 1.7 | HTTP client |
| Lucide React | 0.447 | Icons |
| date-fns | 4.1 | Date formatting |

---

## 📜 License

MIT License — see [LICENSE](LICENSE) for details.

---

## 🤝 Contributing

Pull requests are welcome. For major changes, please open an issue first.

1. Fork the repository
2. Create your feature branch (`git checkout -b feature/new-rule-type`)
3. Commit your changes (`git commit -m 'Add correlation rule type'`)
4. Push to the branch (`git push origin feature/new-rule-type`)
5. Open a Pull Request

---

## 🗺️ Roadmap

- [ ] Multi-user database (PostgreSQL) instead of hardcoded users
- [ ] Elasticsearch index lifecycle management (ILM) for log rotation
- [ ] Full Sigma rule compatibility
- [ ] SOAR integration hooks (webhooks on alert creation)
- [ ] Email/Slack/PagerDuty alert notifications
- [ ] Kibana-style saved visualizations
- [ ] Agent-based log collection (Filebeat integration)
- [ ] Dark/light theme toggle

---

<div align="center">

Built with ❤️ — a full SIEM stack you can actually run on your laptop

</div>
