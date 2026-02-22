# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

ArmaBattles Stats Collector - A Node.js real-time statistics collector for Arma Reforger dedicated servers. Based on [ReforgerJS](https://github.com/ZSU-GG-Reforger/ReforgerJS). Collects game events and syncs to a Laravel backend API at armabattles.com.

## Commands

```bash
npm install          # Install dependencies
npm start            # Run the collector

# Service management
sudo systemctl restart armabattles-stats
sudo journalctl -u armabattles-stats -f  # View logs
```

## Architecture

### Core Modules (`/core/`)

- **`index.js`** - Main EventEmitter hub. Initializes components, loads plugins, handles shutdown.
- **`log-reader.js`** - Tails Arma server logs, emits `line` events.
- **`api-client.js`** - Axios HTTP client for Laravel API with Bearer token auth.
- **`database.js`** - MySQL/PostgreSQL abstraction layer.
- **`rcon-client.js`** - BattlEye RCON protocol over UDP. Handles CRC32 checksums, multi-packet responses.
- **`logger.js`** - Configurable logging (verbose/info/warn/error).

### Plugin System (`/plugins/`)

Each plugin: `constructor(app, options)`, `mount()`, `unmount()`. Access `app.logger`, `app.apiClient`, `app.database`, `app.rconClient`.

| Plugin | Purpose |
|--------|---------|
| `RJSLogParser` | Parses damage events with **hit zones**, chat, editor actions |
| `RJSSupportParser` | Parses kills, connections, bases, XP, distance, vehicles, healing |
| `RavenACParser` | Parses RAVEN ANTI-CHEAT logs from console.log (alerts, stats, audit) |
| `APISync` | Batches and sends all events to Laravel API |
| `RconManager` | Player tracking, kick/ban commands |
| `RconAPI` | HTTP server on port 3001 for external RCON access |
| `ServerManager` | Management API on port 3002: health, config, mods, services, logs, anticheat, player proxy |
| `PlayerStatsReader` | Reads player save files |
| `DBLog` | Local database logging |
| `LogParser` | Legacy console.log parser |

### Event Flow

```
RJS Mods → .json/.log files → Parser Plugins → Events → APISync → Laravel API
                                                      → DBLog → Local DB
RAVEN AC → console.log → RavenACParser → Events → APISync → Laravel API
RCON → rcon-client.js → RconManager → app events
                      → RconAPI (HTTP :3001) → External access
ServerManager (HTTP :3002) → systemctl, config files, logs, RconManager proxy
```

### Key Events

```javascript
// From RJSLogParser
app.emit('rjsDamage', {hitZoneName, damageAmount, isFriendlyFire, ...})
app.emit('rjsChat', {playerName, message, channel})
app.emit('rjsEditorAction', {playerName, action})

// From RJSSupportParser
app.emit('rjsSupportKill', {killerName, victimName, weapon, distance})
app.emit('rjsSupportConnection', {playerName, eventType})
app.emit('rjsSupportDistance', {walkingDistance, vehicles, totalVehicleDistance})
app.emit('rjsSupportXp', {playerName, xpAmount, xpType})

// From RavenACParser (listens to logLine events from console.log)
app.emit('ravenAlert', {eventType, playerId, playerName, isAdmin, reason, raw})
app.emit('ravenStats', {activePlayers, onlinePlayers, potentialCheaters, bannedPlayers, ...})
app.emit('ravenAudit', {sequence, chain, action, playerId, score})
app.emit('ravenMovement', {playerId, playerName, isAdmin, approxSpeed})  // opt-in via trackMovement
```

## RCON Protocol

Arma Reforger uses BattlEye RCON with specific formats:

```bash
players                              # List players (returns "ID ; UID ; Name")
#kick <playerId>                     # Kick player
#ban create <id> <seconds> <reason>  # Ban (0 = permanent)
#ban remove <identityId>             # Unban
#ban list <page>                     # List bans
#shutdown                            # Stop server
#restart                             # Restart scenario
```

**Important:** Server config.json requires `"permission": "admin"` in RCON section for commands to work.

RCON responses come as server messages (packet type 0x02), not command responses. The client buffers these with a 500ms timeout.

## ServerManager API (port 3002)

Management API for Laravel admin panel. Security: Bearer token (`smgr_...`) + IP whitelist. Separate from RconAPI.

Endpoints under `/manage/`:
- `GET /health`, `/status` - Service status, system info, player count
- `GET|PUT /config/arma`, `/config/stats` - Read/write configs (passwords redacted, atomic write with .bak backup)
- `GET|POST|DELETE /mods` - Mod management in Arma config
- `POST /services/arma/{restart|stop|start}` - systemctl via sudo
- `POST /services/stats/restart` - Self-restart (responds first, restarts after 2s)
- `POST /server/update`, `GET /server/update/status` - Async steamcmd update with polling
- `GET /logs/{arma|arma-stdout|stats|stats-service}?lines=N` - Log viewing
- `GET /anticheat` - Latest RAVEN AC stats
- `GET /players`, `POST /players/{kick|ban|unban|broadcast}`, `GET /players/bans` - Proxy to RconManager

Config validation on PUT: requires `bindAddress`, `bindPort`, `rcon.password`, `rcon.port`, `game.maxPlayers`, `game.mods[]`, `game.scenarioId`.

Sudoers: `/etc/sudoers.d/steam-services` grants steam user NOPASSWD for specific systemctl commands only.

## Configuration

`config.json` key sections:
- `server.logDir` - Path to Arma logs
- `server.rconPort`, `server.rconPassword` - RCON credentials
- `api.baseUrl`, `api.apiKey` - Laravel API endpoint and Bearer token
- `plugins[]` - Enable with `disabled: false`, configure via `options`

## File Paths

- Arma logs: `/home/steam/.config/ArmaReforgerServer/logs/logs_*/console.log`
- RJS events: `/home/steam/.config/ArmaReforgerServer/profile/RJS/events/`
- RJSSupport events: `/home/steam/.config/ArmaReforgerServer/profile/RJSSupport/events/`
- Player saves: `/home/steam/.config/ArmaReforgerServer/profile/.save/playersave/`
- App logs: `./logs/`

## API Endpoints (Laravel)

Stats collector sends to these endpoints:
- `POST /damage-events` - Hit zones, friendly fire (batched as `{events: [...]}`)
- `POST /player-kills`, `/connections`, `/base-events`, `/xp-events`
- `POST /player-distance` - Walking/vehicle distance
- `POST /gm-sessions`, `/editor-actions`, `/chat-events`
- `POST /server-status`
- `POST /anticheat-events` - RAVEN AC enforcement actions and alerts
- `POST /anticheat-stats` - RAVEN AC periodic statistics (online, cheaters, bans)
- `POST /player-reports` - In-game player reports (from `#report` chat command)

## RAVEN ANTI-CHEAT Integration

Workshop mod **RAVEN ANTI-CHEAT** (66163589B9704AD9) provides server-side anti-cheat via movement analysis and anomaly scoring.

### How it works

RAVEN logs to the Arma console.log with these prefixes:
- `[RVN AC]` - System events (spawn grace, lifestate, enforcement, movement)
- `[RVN AC AUDIT]` - Audit trail with `seq`, `chain`, `pid`, `score`
- `[RVN AC STATS]` - Periodic stats: `active`, `online`, `potentialCheaters`, `banned`, `confirmed`
- `[RVN AC SCOREBOARD]` - Player scoreboard data

`RavenACParser` listens to `logLine` events (already emitted by log-reader.js), filters lines containing `[RVN AC`, and parses them into structured events. `APISync` then forwards `ravenAlert` and `ravenStats` to the Laravel API.

### Config options

```json
{
  "plugin": "RavenACParser",
  "disabled": false,
  "options": {
    "trackMovement": false
  }
}
```

- `trackMovement` - Emit `ravenMovement` events (high frequency, every ~2s per player). Default `false`.

### APISync options

- `syncAnticheat: true` - Enable sending RAVEN events to Laravel (`/anticheat-events`, `/anticheat-stats`)
- `syncReports: true` - Enable in-game player reports via `#report` chat command → `POST /player-reports`

## Player Reports

Players type `#report PlayerName reason` in chat. APISync intercepts `#report` messages from `rjsChat` events, parses out the target name and reason, and sends to `/player-reports` instead of `/chat-events`. Controlled by `syncReports` option in APISync config.

## Two-VPS Architecture

- **VPS1 (this server)**: Arma Reforger game server + this Node.js stats collector. Collects events and POSTs to VPS2.
- **VPS2 (separate)**: Laravel backend + PostgreSQL database + web frontend at armabattles.com.

Laravel files (`laravel/models/`, `laravel/controllers/`, `laravel/migrations/`) are stored in this repo as reference. They are **not executed here** — they must be copied/deployed to the Laravel VPS.

### Laravel Change Workflow

When adding new data fields or endpoints:
1. Update the Node.js side (parser + APISync) on this VPS
2. Create a `LARAVEL_*_PROMPT.md` file describing the Laravel changes (migrations, models, controller, routes)
3. Give that prompt to Claude on the Laravel VPS to implement the changes there

Existing prompts: `LARAVEL_ADMIN_PROMPT.md`, `LARAVEL_FIX_MIGRATIONS_PROMPT.md`, `LARAVEL_PLAYER_REPORTS_PROMPT.md`, `LARAVEL_ROADKILL_PROMPT.md`

## Laravel Reference Files (`/laravel/`)

- **`controllers/StatsController.php`** — All API endpoints: store events, update player aggregates, leaderboards, stats queries
- **`models/`** — Eloquent models for all tracked entities (Player, PlayerKill, PlayerDistance, Connection, etc.)
- **`migrations/`** — Database schema. Base tables (`2026_02_05_000*`) + update migrations (`2026_02_05_100*`, `2026_02_07_*`)

Key pattern in `StatsController`: `storeKill()` validates + creates `PlayerKill`, then calls `updatePlayerOnKill()` to increment aggregated counters on the `Player` model.

## Related Arma Mods

- **RJS Logger** (6572332E971992EF) - Damage events with hit zones
- **ReforgerJS Support** (685448E58B08F021) - Extended game data (kills, distance, XP)
- **Server Admin Tools** (5AAAC70D754245DD) - In-game admin tools
- **RAVEN ANTI-CHEAT** (66163589B9704AD9) - Server-side anti-cheat with movement analysis
