# SIEM Platform — Complete Setup Guide
# NO Docker required. Step-by-step. Everything explained.

---

## WHAT YOU NEED TO INSTALL FIRST (one-time)

These are programs you install on your computer, not in the project folder.

### 1. Python 3.11 or 3.12
- Windows: https://www.python.org/downloads/ → Download 3.12.x → Run installer → CHECK "Add Python to PATH"
- Mac: Open Terminal → type: `brew install python@3.12`  (if no brew: https://brew.sh first)
- Linux: `sudo apt install python3.12 python3.12-venv python3-pip`

Verify: open a terminal and type `python --version` — should say 3.11 or 3.12

### 2. Node.js 20
- All platforms: https://nodejs.org → Download "LTS" version (20.x)
- Run the installer, keep all defaults
- Verify: `node --version` should say v20.x.x

### 3. Elasticsearch (the database)
This is the only "server" you need. It's just a program you run locally.

- Go to: https://www.elastic.co/d ownloads/elasticsearch
- Download the ZIP/TAR for your OS (pick the one WITHOUT docker)
- Extract it anywhere, e.g. C:\elasticsearch or ~/elasticsearch
- To start it:
  - Windows: double-click `bin\elasticsearch.bat`
  - Mac/Linux: run `bin/elasticsearch` in terminal
- Wait 30 seconds, then open https://localhost:9200 in browser
- You should see JSON with "name" and "version" — that means it's running
- IMPORTANT: The first time it starts, it may ask you to set a password. 
  If it does, note the password. If not, no password is needed.
- Keep this terminal window open while using the SIEM.

### 4. Redis (the message queue)
- Windows: https://github.com/microsoftarchive/redis/releases → download Redis-x64-3.0.504.zip → extract → run `redis-server.exe`
- Mac: `brew install redis` then `brew services start redis`
- Linux: `sudo apt install redis-server` then `sudo systemctl enable redis-server` and `sudo systemctl start redis`
- Verify: `redis-cli ping` should reply `PONG`

---

## PROJECT FILE STRUCTURE

After you extract the zip, your folder should look exactly like this:

```
siem/
├── backend/                          ← Python FastAPI server
│   ├── main.py                       ← Entry point, run this
│   ├── requirements.txt              ← Python packages list
│   ├── .env                          ← YOU CREATE THIS (copy from .env.example)
│   ├── .env.example                  ← Template for .env
│   │
│   ├── api/                          ← HTTP endpoints
│   │   ├── __init__.py
│   │   ├── auth.py                   ← Login/logout
│   │   ├── logs.py                   ← Query logs
│   │   ├── alerts.py                 ← Manage alerts
│   │   ├── stats.py                  ← Dashboard stats
│   │   ├── search.py                 ← Search & saved searches
│   │   ├── simulation.py             ← Attack simulations
│   │   └── websocket.py              ← Real-time streaming
│   │
│   ├── core/                         ← Core infrastructure
│   │   ├── __init__.py
│   │   ├── config.py                 ← All settings (reads from .env)
│   │   ├── elasticsearch.py          ← Database connection
│   │   ├── redis.py                  ← Queue connection
│   │   └── security.py               ← JWT auth, passwords
│   │
│   ├── models/
│   │   ├── __init__.py
│   │   └── log.py                    ← Data shapes (what a log looks like)
│   │
│   ├── ingestion/
│   │   ├── __init__.py
│   │   ├── parser.py                 ← Reads raw log text, extracts fields
│   │   └── syslog.py                 ← UDP/TCP syslog listener
│   │
│   ├── processing/
│   │   ├── __init__.py
│   │   └── worker.py                 ← Background job: Redis → ES pipeline
│   │
│   ├── rules/
│   │   ├── __init__.py
│   │   └── engine.py                 ← Loads YAML rules, detects threats
│   │
│   ├── enrichment/
│   │   ├── __init__.py
│   │   ├── geoip.py                  ← Adds country/city to IPs
│   │   └── threat_intel.py           ← Checks if IP is malicious
│   │
│   ├── detection/
│   │   ├── __init__.py
│   │   └── anomaly.py                ← Z-score anomaly detection
│   │
│   ├── alerting/
│   │   ├── __init__.py
│   │   └── manager.py                ← Creates and stores alerts
│   │
│   └── simulation/
│       ├── __init__.py
│       └── engine.py                 ← Generates fake attack logs for testing
│
├── frontend/                         ← Next.js web UI
│   ├── package.json                  ← Node packages list
│   ├── next.config.js                ← Next.js config
│   ├── tailwind.config.js            ← CSS framework config
│   ├── postcss.config.js             ← CSS processing
│   ├── tsconfig.json                 ← TypeScript config
│   ├── .env.local                    ← YOU CREATE THIS (copy from .env.local.example)
│   ├── .env.local.example            ← Template
│   │
│   └── src/
│       ├── app/                      ← Next.js pages (each folder = a URL)
│       │   ├── layout.tsx            ← Root HTML wrapper
│       │   ├── page.tsx              ← "/" redirects to /dashboard
│       │   ├── globals.css           ← Global styles
│       │   ├── login/page.tsx        ← /login page
│       │   ├── dashboard/page.tsx    ← /dashboard page (main)
│       │   ├── alerts/page.tsx       ← /alerts page
│       │   ├── events/page.tsx       ← /events live feed
│       │   ├── investigation/page.tsx ← /investigation pivot tool
│       │   ├── search/page.tsx       ← /search page
│       │   └── simulation/page.tsx   ← /simulation page
│       │
│       ├── components/               ← Reusable UI pieces
│       │   ├── alerts/AlertPanel.tsx
│       │   ├── charts/TimelineChart.tsx
│       │   ├── charts/EventTypeChart.tsx
│       │   ├── charts/GeoMap.tsx
│       │   ├── dashboard/Sidebar.tsx
│       │   ├── dashboard/StatCard.tsx
│       │   ├── dashboard/SeverityBadge.tsx
│       │   └── feed/LiveEventFeed.tsx
│       │
│       ├── lib/
│       │   ├── api.ts                ← All HTTP calls to backend
│       │   └── utils.ts              ← Helper functions, colors
│       │
│       ├── store/
│       │   └── auth.ts               ← Login state management
│       │
│       └── types/
│           └── index.ts              ← TypeScript type definitions
│
└── infra/
    └── rules/                        ← Detection rule files (YAML)
        ├── ssh_brute_force.yml
        ├── web_attacks.yml
        ├── privilege_escalation.yml
        └── threat_intel.yml
```

---

## STEP 1 — EXTRACT THE ZIP

Download `siem-complete.zip` and extract it. You'll get a folder called `siem`.
Put it wherever you want, e.g.:
- Windows: `C:\Projects\siem\`
- Mac/Linux: `~/projects/siem/`

---

## STEP 2 — SET UP THE BACKEND

Open a terminal/command prompt and navigate to the backend folder:

```
cd C:\Projects\siem\backend        (Windows)
cd ~/projects/siem/backend         (Mac/Linux)
```

### 2a. Create a virtual environment
This keeps Python packages isolated to this project:

```bash
py -m venv venv
```

This creates a `venv` folder inside `backend/`. Do NOT manually edit anything inside it.

### 2b. Activate the virtual environment

Windows (Command Prompt):
```
venv\Scripts\activate.bat
```

Windows (PowerShell):
```
venv\Scripts\Activate.ps1
```
(If PowerShell blocks it: run `Set-ExecutionPolicy RemoteSigned -Scope CurrentUser` first)

Mac/Linux:
```bash
source venv/bin/activate
```

Your terminal prompt should now show `(venv)` at the start. 
You must do this every time you open a new terminal for the backend.

### 2c. Install Python packages

```bash
pip install -r requirements.txt
```

This downloads and installs all the libraries. Takes 1-3 minutes.

### 2d. Create your .env file

Copy the example file:
- Windows: `copy .env.example .env`
- Mac/Linux: `cp .env.example .env`

Open `.env` in any text editor (Notepad, VS Code, etc.) and set these values:

```env
# CHANGE THIS — make it a long random string, like a password
SECRET_KEY=pick-any-long-random-string-here-abc123xyz789

# Elasticsearch — if you left security OFF (default for new install):
ES_HOST=https://localhost:9200
ES_USERNAME=elastic
ES_PASSWORD=

# If Elasticsearch asked you for a password during first start, put it here:
# ES_PASSWORD=whatever-it-gave-you

# Redis — default settings, usually fine as-is:
REDIS_HOST=localhost
REDIS_PORT=6379

# Leave everything else as default for now
```

### 2e. Start the backend

Make sure your virtual environment is activated (you see `(venv)`), then:

```bash
uvicorn main:app --reload --host 0.0.0.0 --port 8000
```

You should see output like:
```
INFO:     Started server process
INFO:     Waiting for application startup.
INFO:     Initializing SIEM platform...
INFO:     Connected to Elasticsearch 8.x.x
INFO:     Connected to Redis
INFO:     SIEM platform ready
INFO:     Uvicorn running on http://0.0.0.0:8000
```

If you see errors, see the TROUBLESHOOTING section at the bottom.

Open http://localhost:8000/docs in your browser — you should see the API documentation.

**Keep this terminal open.** The backend must stay running.

---

## STEP 3 — SET UP THE FRONTEND

Open a NEW terminal window (leave the backend running in the other one).

Navigate to the frontend folder:
```
cd C:\Projects\siem\frontend       (Windows)
cd ~/projects/siem/frontend        (Mac/Linux)
```

### 3a. Create your .env.local file

Copy the example:
- Windows: `copy .env.local.example .env.local`
- Mac/Linux: `cp .env.local.example .env.local`

Open `.env.local` — it should contain:
```
NEXT_PUBLIC_API_URL=http://localhost:8000
NEXT_PUBLIC_WS_URL=ws://localhost:8000
```

These are correct if you're running everything on the same computer. Don't change them.

### 3b. Install Node packages

```bash
npm install
```

This creates a `node_modules` folder (it will be large, ~300MB, this is normal).
Takes 2-5 minutes depending on internet speed.

### 3c. Start the frontend

```bash
npm run dev
```

You should see:
```
▲ Next.js 14.x.x
- Local:        http://localhost:3000
- Ready in 2.5s
```

Open http://localhost:3000 in your browser.

**Keep this terminal open too.**

---

## STEP 4 — LOG IN

Go to http://localhost:3000

You'll see the login screen. Use these credentials:

| Username | Password    | Role    | Access                    |
|----------|-------------|---------|---------------------------|
| admin    | admin123    | Admin   | Everything                |
| analyst  | analyst123  | Analyst | View only, no admin tasks |

---

## STEP 5 — GENERATE TEST DATA

The dashboard will be empty at first. Go to the **Simulation** tab and click "Launch Full Chain" to generate realistic attack logs. Wait ~10 seconds, then go back to the Dashboard — you'll see data populate.

---

## WHAT YOU NEED TO CHANGE / CONFIGURE

### Things you MUST change before using this seriously:

#### 1. SECRET_KEY (in `backend/.env`)
Change this to any long random string. This signs your login tokens.
```
SECRET_KEY=my-very-long-random-secret-key-change-this-1234567890abcdef
```

#### 2. User passwords (in `backend/core/security.py`)
The demo users are hardcoded. To change passwords, find this section:

```python
DEMO_USERS = {
    "admin": {
        "username": "admin",
        "hashed_password": pwd_context.hash("admin123"),   # ← change "admin123"
        "role": "admin",
        "full_name": "System Administrator",
    },
    "analyst": {
        "username": "analyst",
        "hashed_password": pwd_context.hash("analyst123"), # ← change "analyst123"
        "role": "analyst",
        "full_name": "Security Analyst",
    },
}
```

Replace `"admin123"` and `"analyst123"` with your own passwords. 
After changing, restart the backend.

#### 3. Elasticsearch password (in `backend/.env`)
If your Elasticsearch installation requires authentication:
```
ES_PASSWORD=your-elasticsearch-password
```

### Things you CAN change (optional):

#### 4. Elasticsearch index names (`backend/.env`)
If you want to use different index names (e.g. if you already have indices):
```
ES_LOG_INDEX=my-siem-logs
ES_ALERT_INDEX=my-siem-alerts
```

#### 5. API URL if running on a server (`frontend/.env.local`)
If the backend is on a different machine:
```
NEXT_PUBLIC_API_URL=http://192.168.1.100:8000
NEXT_PUBLIC_WS_URL=ws://192.168.1.100:8000
```

#### 6. Threat Intelligence API (optional)
Sign up free at https://www.abuseipdb.com and get an API key.
Add to `backend/.env`:
```
THREAT_INTEL_API_KEY=your-abuseipdb-key-here
```

#### 7. GeoIP database (optional, for real country lookups)
- Sign up free at https://www.maxmind.com
- Download GeoLite2-City.mmdb
- Place it at: `siem/infra/geoip/GeoLite2-City.mmdb`
  (create the `geoip` folder if it doesn't exist)
- Set in `backend/.env`:
  ```
  GEOIP_DB_PATH=../infra/geoip/GeoLite2-City.mmdb
  ```
Without this file, the app uses realistic mock geo data — everything still works.

---

## RUNNING IT EVERY TIME

You need 3 things running simultaneously, each in its own terminal:

**Terminal 1 — Elasticsearch:**
- Navigate to where you extracted Elasticsearch
- Windows: `bin\elasticsearch.bat`
- Mac/Linux: `bin/elasticsearch`

**Terminal 2 — Backend:**
```bash
cd path/to/siem/backend
source venv/bin/activate    (Mac/Linux)
venv\Scripts\activate.bat   (Windows)
uvicorn main:app --reload --host 0.0.0.0 --port 8000
```

**Terminal 3 — Frontend:**
```bash
cd path/to/siem/frontend
npm run dev
```

Then open: http://localhost:3000

Redis must also be running (it starts automatically on Mac with `brew services`, 
on Linux with `systemctl`, on Windows you need to run `redis-server.exe`).

---

## TROUBLESHOOTING

### "Connection refused" or "Elasticsearch not initialized"
- Make sure Elasticsearch is running and accessible at http://localhost:9200
- If Elasticsearch has security enabled and you see 401 errors, set ES_PASSWORD in your .env

### "ModuleNotFoundError" when starting backend
- Make sure your virtual environment is activated (you see `(venv)` in your prompt)
- Run `pip install -r requirements.txt` again

### Frontend shows "Network Error" or can't reach backend
- Make sure the backend is running on port 8000
- Check that your .env.local has `NEXT_PUBLIC_API_URL=http://localhost:8000`
- Make sure there's no firewall blocking port 8000

### "Redis connection warning"
- Redis is not running. 
- Windows: run `redis-server.exe`
- Mac: `brew services start redis`
- Linux: `sudo systemctl start redis`
- The app will still work without Redis, but log ingestion won't work

### PowerShell "cannot be loaded because running scripts is disabled"
Run this once in PowerShell as Administrator:
```powershell
Set-ExecutionPolicy RemoteSigned -Scope CurrentUser
```

### Port 3000 or 8000 already in use
Change the port:
- Backend: `uvicorn main:app --reload --port 8001`
- Then update frontend .env.local: `NEXT_PUBLIC_API_URL=http://localhost:8001`
- Frontend: `npm run dev -- --port 3001`

### Elasticsearch won't start on Windows — "insufficient memory"
Edit `config/jvm.options` in your Elasticsearch folder and change:
```
-Xms4g
-Xmx4g
```
to:
```
-Xms512m
-Xmx512m
```

---

## IMPORTANT NOTES ABOUT `node_modules`

The `node_modules` folder does NOT come in the zip (it would be 300MB).
You create it by running `npm install` in the `frontend/` folder.
Never manually edit anything inside `node_modules`.

Similarly, `venv/` does NOT come in the zip. 
You create it with `python -m venv venv` and then `pip install -r requirements.txt`.

---

## PORTS USED

| Port | What runs there         |
|------|------------------------|
| 3000 | Frontend (Next.js)     |
| 8000 | Backend (FastAPI)      |
| 9200 | Elasticsearch          |
| 6379 | Redis                  |

All of these are local only — nothing is exposed to the internet unless you specifically set that up.
