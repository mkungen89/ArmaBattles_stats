# Server Manager API - TODO

## Koncept

Bygga en **ServerManager.js** plugin i stats collectorn som exponerar ett management-API på port 3002. Ingen Docker, ingen publik webbpanel. Laravel-sidan (armabattles.com) bygger admin-UI:t och pratar med detta API. Skyddas med separat API-nyckel + IP-whitelist.

```
Laravel admin (armabattles.com)  →  ServerManager API (:3002)  →  Game server
     [admin auth]                    [API key + IP whitelist]     [systemctl, config, RCON]
```

## Arkitekturbeslut

**Ny plugin `ServerManager.js`** istället för att utöka RconAPI:
- Separat port (3002) - enklare brandväggsregler
- Separat API-nyckel - inte samma som stats sync
- RconAPI (3001) förblir orörd
- Följer befintligt plugin-mönster: constructor/mount/unmount

## Filer att skapa/ändra

| Fil | Ändring |
|-----|---------|
| `plugins/ServerManager.js` | **NY** - Hela management-API:et (~600-800 rader) |
| `config.json` | Lägg till ServerManager i plugins-arrayen |
| `/etc/sudoers.d/steam-services` | **NY** - Begränsad sudo för systemctl |

**Inga nya npm-dependencies** - använder bara Node.js inbyggda: `http`, `fs`, `path`, `os`, `child_process`.

## Säkerhet

1. **IP-whitelist** - Bara Laravel-serverns IP accepteras
2. **Separat Bearer token** - Egen API-nyckel (`smgr_...`), inte samma som stats sync
3. **Brandvägg** - `ufw allow from LARAVEL_IP to any port 3002`
4. **Begränsad sudo** - Bara specifika systemctl-kommandon (inga wildcards)

Sudoers (`/etc/sudoers.d/steam-services`):
```
steam ALL=(ALL) NOPASSWD: /usr/bin/systemctl restart arma-reforger
steam ALL=(ALL) NOPASSWD: /usr/bin/systemctl restart armabattles-stats
steam ALL=(ALL) NOPASSWD: /usr/bin/systemctl stop arma-reforger
steam ALL=(ALL) NOPASSWD: /usr/bin/systemctl start arma-reforger
steam ALL=(ALL) NOPASSWD: /usr/bin/systemctl status arma-reforger
steam ALL=(ALL) NOPASSWD: /usr/bin/systemctl status armabattles-stats
steam ALL=(ALL) NOPASSWD: /usr/bin/systemctl is-active arma-reforger
steam ALL=(ALL) NOPASSWD: /usr/bin/systemctl is-active armabattles-stats
```

## Config-tillägg

```json
{
  "plugin": "ServerManager",
  "disabled": false,
  "options": {
    "port": 3002,
    "apiKey": "smgr_GENERERA_SÄKER_NYCKEL",
    "allowedIPs": ["LARAVEL_VPS_IP"],
    "armaConfigPath": "/home/steam/.config/ArmaReforgerServer/config.json",
    "statsConfigPath": "/home/steam/armabattles-stats/config.json",
    "armaServerDir": "/home/steam/arma-reforger",
    "armaLogDir": "/home/steam/.config/ArmaReforgerServer/logs",
    "statsLogDir": "/home/steam/armabattles-stats/logs",
    "serverLogPath": "/home/steam/arma-reforger/server.log",
    "addonsDir": "/home/steam/.config/ArmaReforgerServer/addons",
    "installScript": "/home/steam/arma-reforger/install_server.sh",
    "armaServiceName": "arma-reforger",
    "statsServiceName": "armabattles-stats",
    "maxLogLines": 500
  }
}
```

## API Endpoints (alla under `/manage/`)

### Hälsa & Status
| Method | Path | Beskrivning |
|--------|------|-------------|
| GET | `/manage/health` | Snabb hälsocheck (services, RCON, API) |
| GET | `/manage/status` | Detaljerad status (CPU, RAM, disk, spelare, uptime) |

### Config-hantering
| Method | Path | Beskrivning |
|--------|------|-------------|
| GET | `/manage/config/arma` | Läs Arma-serverconfig |
| PUT | `/manage/config/arma` | Uppdatera Arma-config (med validering + backup) |
| GET | `/manage/config/stats` | Läs stats collector config (lösenord redacted) |
| PUT | `/manage/config/stats` | Uppdatera stats config |

### Mod-hantering
| Method | Path | Beskrivning |
|--------|------|-------------|
| GET | `/manage/mods` | Lista installerade moddar (config + addons-mapp) |
| POST | `/manage/mods` | Lägg till mod (workshop ID + namn) |
| DELETE | `/manage/mods/:modId` | Ta bort mod från config |

### Service-kontroll
| Method | Path | Beskrivning |
|--------|------|-------------|
| POST | `/manage/services/arma/restart` | Starta om Arma-servern |
| POST | `/manage/services/arma/stop` | Stoppa Arma-servern |
| POST | `/manage/services/arma/start` | Starta Arma-servern |
| POST | `/manage/services/stats/restart` | Starta om stats collector (self-restart) |

### Server-uppdatering
| Method | Path | Beskrivning |
|--------|------|-------------|
| POST | `/manage/server/update` | Starta steamcmd-uppdatering (asynkron) |
| GET | `/manage/server/update/status` | Kolla uppdateringsstatus |

### Loggar
| Method | Path | Beskrivning |
|--------|------|-------------|
| GET | `/manage/logs/arma?lines=100` | Arma console.log (senaste N rader) |
| GET | `/manage/logs/arma-stdout?lines=100` | Arma server.log |
| GET | `/manage/logs/stats?lines=100` | Stats collector logg |
| GET | `/manage/logs/stats-service?lines=100` | Stats service.log |

### Anticheat
| Method | Path | Beskrivning |
|--------|------|-------------|
| GET | `/manage/anticheat` | Senaste RAVEN AC-statistik |

### Spelarhantering (proxy till RconManager)
| Method | Path | Beskrivning |
|--------|------|-------------|
| GET | `/manage/players` | Online-spelare |
| POST | `/manage/players/kick` | Kicka spelare |
| POST | `/manage/players/ban` | Banna spelare |
| POST | `/manage/players/unban` | Ta bort ban |
| GET | `/manage/players/bans` | Lista bans |
| POST | `/manage/players/broadcast` | Broadcast-meddelande |

## Viktiga implementationsdetaljer

### Config-validering (Arma)
- Kräv: `bindAddress`, `bindPort`, `rcon` (med password + port), `game` (med maxPlayers, mods array, scenarioId)
- Vägra tom `rcon.password`
- Atomic write: skriv till `.tmp` → backup `.bak` → rename till original

### Self-restart (stats collector)
1. Skicka HTTP response först
2. Vänta 2 sekunder (setTimeout)
3. Kör `sudo systemctl restart armabattles-stats`
4. systemd tar hand om resten (RestartSec=10 i service-filen)

### Server-uppdatering
1. Stoppa Arma (`systemctl stop`)
2. Kör `install_server.sh` (steamcmd, 10 min timeout)
3. Starta Arma (`systemctl start`)
4. Spåra status i `this.updateInProgress` - klienten pollar `/update/status`

### Lösenords-redacting i GET config
- `rcon.password`, `api.apiKey`, `database.password` → `"***REDACTED***"`
- PUT accepterar `"***REDACTED***"` och behåller befintligt värde

## Implementationsfaser

### Fas 1 - Grund
- [ ] Skapa sudoers-fil för steam-användaren
- [ ] Skapa `ServerManager.js` med HTTP-server, auth middleware, routing
- [ ] Implementera `GET /manage/health` och `GET /manage/status`
- [ ] Lägg till i config.json, starta om, testa med curl

### Fas 2 - Config & Moddar
- [ ] Config read/write endpoints med validering och atomic write
- [ ] Mod list/add/remove endpoints

### Fas 3 - Service-kontroll
- [ ] Arma start/stop/restart
- [ ] Stats collector self-restart
- [ ] Server update med steamcmd

### Fas 4 - Loggar & Anticheat
- [ ] Log viewer (readLastLines helper)
- [ ] Anticheat status endpoint

### Fas 5 - Spelarhantering
- [ ] Proxy-endpoints till befintlig RconManager

### Fas 6 - Harden & Test
- [ ] Brandvägg (ufw allow from LARAVEL_IP to port 3002)
- [ ] Testa alla endpoints lokalt och från Laravel-servern
- [ ] Generera Laravel-prompt för admin-dashboard

## Verifiering

1. `curl -H "Authorization: Bearer smgr_..." http://localhost:3002/manage/health`
2. Samma curl från Laravel-servern
3. PUT en ändrad config, verifiera backup skapas
4. Trigga restart via API, verifiera att service kommer tillbaka
5. Lägg till/ta bort mod via API, verifiera config.json uppdateras

## Referensfiler

- `plugins/RconAPI.js` - Referens för HTTP server + auth pattern
- `plugins/RconManager.js` - Spelarhantering att proxy:a till
- `plugins/RavenACParser.js` - ravenStats events att lyssna på
- `core/api-client.js` - API client referens
- `index.js` - Plugin loading, app.plugins, app.rconClient, app.serverQuery
- `/home/steam/.config/ArmaReforgerServer/config.json` - Arma config struktur
