# ArmaBattles Stats - Arkitektur Översikt

## 🏗️ System Arkitektur

```
┌─────────────────────────────────────────────────────────────────┐
│                     VPS 1 - Arma Game Server                    │
│                      (arma.dindomain.se)                        │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  ┌──────────────────────────────────────────────────────────┐  │
│  │           Arma Reforger Dedicated Server                 │  │
│  │                                                           │  │
│  │  • Players connect and play                              │  │
│  │  • Game events occur (kills, deaths, captures)           │  │
│  │  • Writes to console.log every second                    │  │
│  │                                                           │  │
│  │  Loggar till:                                            │  │
│  │  /profile/logs/logs_2025-02-04_10-30-45/console.log     │  │
│  └─────────────────┬────────────────────────────────────────┘  │
│                    │ (log files)                               │
│                    ↓                                            │
│  ┌──────────────────────────────────────────────────────────┐  │
│  │         ArmaBattles Stats Collector (Node.js)            │  │
│  │                                                           │  │
│  │  Core Modules:                                           │  │
│  │  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐     │  │
│  │  │ LogReader   │  │  Database   │  │ API Client  │     │  │
│  │  │  (Tail)     │  │  (pg/mysql) │  │  (axios)    │     │  │
│  │  └─────────────┘  └─────────────┘  └─────────────┘     │  │
│  │                                                           │  │
│  │  Plugins:                                                │  │
│  │  • LogParser   - Parsar kills, deaths, connections      │  │
│  │  • DBLog       - Sparar player sessions                 │  │
│  │  • APISync     - Batch-synkar till Laravel API          │  │
│  │                                                           │  │
│  │  Buffrar data i minnet:                                 │  │
│  │  killBuffer[] = [{killer, victim, weapon, timestamp}]   │  │
│  │                                                           │  │
│  └──────────────┬──────────────────┬────────────────────────┘  │
│                 │                  │                            │
│                 │ (API POST)       │ (PostgreSQL TCP)           │
│                 │ HTTPS/443        │ Port 5432                  │
└─────────────────┼──────────────────┼────────────────────────────┘
                  │                  │
                  │ Internet         │
                  ↓                  ↓
┌─────────────────────────────────────────────────────────────────┐
│                    VPS 2 - Web Server                           │
│                     (armabattles.se)                            │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  ┌──────────────────────────────────────────────────────────┐  │
│  │              Laravel Backend (PHP 8.2)                   │  │
│  │                                                           │  │
│  │  API Routes (protected by Bearer token):                │  │
│  │  • POST /api/player-stats    - Spara spelstatistik      │  │
│  │  • POST /api/kills           - Logga kill event         │  │
│  │  • POST /api/kills/batch     - Batch kills (10-100)     │  │
│  │  • POST /api/server-status   - Server heartbeat         │  │
│  │                                                           │  │
│  │  Controllers:                                            │  │
│  │  • PlayerStatsController::store()                        │  │
│  │  • KillController::batchStore()                          │  │
│  │  • ServerStatusController::store()                       │  │
│  │                                                           │  │
│  └─────────────────┬────────────────────────────────────────┘  │
│                    │ (SQL queries)                             │
│                    ↓                                            │
│  ┌──────────────────────────────────────────────────────────┐  │
│  │            PostgreSQL Database 15                        │  │
│  │                                                           │  │
│  │  Tables:                                                 │  │
│  │  ┌──────────────────┐  ┌──────────────────┐            │  │
│  │  │     players      │  │ player_sessions  │            │  │
│  │  ├──────────────────┤  ├──────────────────┤            │  │
│  │  │ id (SERIAL)      │  │ id               │            │  │
│  │  │ player_name      │  │ player_id (FK)   │            │  │
│  │  │ uuid (UNIQUE)    │  │ session_start    │            │  │
│  │  │ ip_address       │  │ session_end      │            │  │
│  │  │ total_playtime   │  │ duration         │            │  │
│  │  │ first_seen       │  └──────────────────┘            │  │
│  │  │ last_seen        │                                   │  │
│  │  └──────────────────┘                                   │  │
│  │                                                           │  │
│  │  ┌──────────────────┐  ┌──────────────────┐            │  │
│  │  │      kills       │  │  server_status   │            │  │
│  │  ├──────────────────┤  ├──────────────────┤            │  │
│  │  │ id               │  │ id               │            │  │
│  │  │ server_id        │  │ server_id        │            │  │
│  │  │ killer           │  │ players          │            │  │
│  │  │ victim           │  │ max_players      │            │  │
│  │  │ weapon           │  │ map              │            │  │
│  │  │ timestamp        │  │ timestamp        │            │  │
│  │  └──────────────────┘  └──────────────────┘            │  │
│  │                                                           │  │
│  │  Indexes för prestanda:                                 │  │
│  │  • idx_uuid ON players(uuid)                            │  │
│  │  • idx_player ON player_sessions(player_id)             │  │
│  │  • idx_timestamp ON kills(timestamp)                    │  │
│  │                                                           │  │
│  └──────────────────────────────────────────────────────────┘  │
│                                                                 │
│  ┌──────────────────────────────────────────────────────────┐  │
│  │              Web Dashboard (Vue.js/Blade)                │  │
│  │                                                           │  │
│  │  Public Pages:                                           │  │
│  │  • /                    - Hem med server status         │  │
│  │  • /stats               - Global statistik              │  │
│  │  • /leaderboard         - Top 100 spelare               │  │
│  │  • /player/{uuid}       - Spelare profil                │  │
│  │                                                           │  │
│  │  Live Updates:                                           │  │
│  │  • WebSocket för live kill feed                         │  │
│  │  • Server status uppdateras var 2:e minut               │  │
│  │                                                           │  │
│  └──────────────────────────────────────────────────────────┘  │
│                                                                 │
│  ┌──────────────────────────────────────────────────────────┐  │
│  │                  Nginx Web Server                        │  │
│  │                                                           │  │
│  │  • SSL/TLS (Let's Encrypt)                              │  │
│  │  • Reverse proxy till Laravel                            │  │
│  │  • Rate limiting: 60 req/min per IP                     │  │
│  │  • Caching för static assets                            │  │
│  │                                                           │  │
│  └──────────────────────────────────────────────────────────┘  │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

## 📊 Data Flow

### 1. Game Event → Log File (VPS 1)
```
Player "John" kills Player "Jane" with M16A2
          ↓
Arma Server writes to console.log:
"2025-02-04 15:30:45 | KILL | John killed Jane with M16A2"
```

### 2. Log Parsing (VPS 1)
```
LogReader (tail) reads new line
          ↓
Emits event: 'logLine'
          ↓
LogParser plugin receives line
          ↓
Parses with regex patterns
          ↓
Emits event: 'kill' with data:
{
  killer: "John",
  victim: "Jane", 
  weapon: "M16A2",
  timestamp: 1738665045000
}
```

### 3. Data Storage & API Sync (VPS 1)
```
DBLog plugin                    APISync plugin
     ↓                               ↓
Saves to local DB              Adds to killBuffer[]
(immediate)                    (batched)
     ↓                               ↓
INSERT INTO players            Wait until buffer has 10 kills
                               OR 5 minutes elapsed
                                    ↓
                               POST /api/kills/batch
                               {
                                 data: [
                                   {killer, victim, weapon, timestamp},
                                   {killer, victim, weapon, timestamp},
                                   ...
                                 ]
                               }
```

### 4. API Processing (VPS 2)
```
Laravel receives POST /api/kills/batch
          ↓
Validates Bearer token
          ↓
KillController::batchStore()
          ↓
Validates data structure
          ↓
Loops through kills array
          ↓
For each kill:
  - Find or create killer in players table
  - Find or create victim in players table  
  - Insert into kills table
          ↓
Return 200 OK response
```

### 5. Web Display (VPS 2)
```
User visits armabattles.se/stats
          ↓
Laravel query:
SELECT 
  killer, 
  COUNT(*) as kill_count
FROM kills
GROUP BY killer
ORDER BY kill_count DESC
LIMIT 100
          ↓
Render leaderboard view
          ↓
Browser displays top killers
```

## 🔄 Sync Intervals

| Plugin | Interval | Beskrivning |
|--------|----------|-------------|
| **LogReader** | Real-time | Tail -f på log file |
| **DBLog** | 1 minut | Synkar spelare till databas |
| **APISync (kills)** | 5 minuter eller 10 events | Batch-skickar kills till API |
| **APISync (server status)** | 2 minuter | Skickar heartbeat till API |

## 🚦 Error Handling

### Scenario 1: VPS 2 är nere
```
APISync försöker POST request
          ↓
Connection refused / Timeout
          ↓
APISync behåller data i buffer
          ↓
Retry vid nästa interval (5 min)
          ↓
Om DBLog är enabled:
  Data är säkrad lokalt
```

### Scenario 2: Database connection failure
```
Database.connect() throws error
          ↓
Logger.error("Database connection failed")
          ↓
Plugin continues if API is enabled
          ↓
Only API sync works
```

### Scenario 3: Network latency
```
API request tar >10s
          ↓
Axios timeout (10000ms)
          ↓
Request fails, data behålls i buffer
          ↓
Retry nästa sync cycle
```

## 🔒 Säkerhet

### Authentication Flow
```
VPS 1                              VPS 2
  │                                  │
  │  POST /api/kills                 │
  │  Authorization: Bearer TOKEN     │
  ├─────────────────────────────────>│
  │                                  │
  │                                  ├─ Validate token
  │                                  ├─ Check token in DB
  │                                  ├─ Verify not expired
  │                                  │
  │  200 OK                          │
  │<─────────────────────────────────┤
  │                                  │
```

### Firewall Rules

**VPS 1 (Arma Server):**
```
ALLOW 2001 (Query Port)
ALLOW 2302 (RCON Port) from trusted IPs only
ALLOW 22 (SSH) from trusted IPs only
```

**VPS 2 (Web Server):**
```
ALLOW 80, 443 (HTTP/HTTPS)
ALLOW 5432 (PostgreSQL) from VPS 1 IP only
ALLOW 22 (SSH) from trusted IPs only
DENY 5432 from all other IPs
```

## 📈 Skalbarhet

### Lägg till fler Arma servrar
```
VPS 1A (Server #1)  ────┐
                        │
VPS 1B (Server #2)  ────┼───> VPS 2 (Web + DB)
                        │
VPS 1C (Server #3)  ────┘

Varje server har unik server.id i config:
Server #1: "id": 1
Server #2: "id": 2  
Server #3: "id": 3
```

### Database scaling
```
När databas blir stor (1M+ players):
1. Partitioning av kills table per månad
2. Separate läs-replika för web queries
3. Redis cache för leaderboard
4. Archive gamla data till S3
```

## 🎯 Performance Metrics

**Typisk belastning:**
- Log parsing: <1% CPU
- API sync: ~100 KB/5min
- Database writes: 10-50 queries/min
- Memory: 50-100 MB

**Under high load (64 players, battle):**
- Log parsing: 2-5% CPU
- API sync: ~500 KB/5min  
- Database writes: 100-200 queries/min
- Memory: 100-200 MB

## 📚 Relaterad Dokumentation

- [TWO-VPS-SETUP.md](TWO-VPS-SETUP.md) - Fullständig setup guide
- [POSTGRESQL.md](POSTGRESQL.md) - PostgreSQL konfiguration
- [README.md](README.md) - Allmän dokumentation
- [INSTALL.md](INSTALL.md) - Installation guide
