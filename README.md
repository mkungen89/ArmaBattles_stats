# ArmaBattles Stats Collector

**Modified from [ReforgerJS](https://github.com/ZSU-GG-Reforger/ReforgerJS) by ZSU-GG-Reforger**  
**License:** BSL-1.0 (Boost Software License)

Real-time Arma Reforger server statistics collector that syncs to the ArmaBattles Laravel backend.

## Features

- ✅ Real-time log parsing from Arma Reforger dedicated server
- ✅ Tracks kills, deaths, player connections, base captures
- ✅ **Supports both MySQL and PostgreSQL databases**
- ✅ Laravel API integration
- ✅ Server status monitoring
- ✅ Batch API syncing for efficiency
- ✅ Plugin-based architecture
- ✅ Comprehensive logging

## Prerequisites

- Node.js 18.x or higher
- Arma Reforger Dedicated Server
- **MySQL 5.7+ / MariaDB 10.3+ OR PostgreSQL 12+**
- Access to server log directory
- ArmaBattles Laravel backend (optional)

## Installation

### 1. Clone/Download the Project

```bash
git clone <your-repo-url> armabattles-stats
cd armabattles-stats
```

### 2. Install Dependencies

```bash
npm install
```

### 3. Configure the Application

```bash
cp config.example.json config.json
```

Edit `config.json` and configure:

#### Server Settings
```json
"server": {
  "id": 1,
  "name": "ArmaBattles Server",
  "host": "YOUR_SERVER_IP",
  "queryPort": 2001,
  "rconPort": 2302,
  "rconPassword": "your_rcon_password",
  "logReaderMode": "tail",
  "logDir": "/path/to/arma/reforger/profile/logs"
}
```

**Important:** Set `logDir` to your Arma Reforger server's log directory:
- **Linux:** `/home/steam/.local/share/ArmaReforgerServer/profile/logs` (or your custom profile path)
- **Windows:** `C:\Users\YourUser\Documents\My Games\ArmaReforgerServer\profile\logs`

#### API Settings (ArmaBattles Laravel Backend)
```json
"api": {
  "enabled": true,
  "baseUrl": "https://armabattles.se/api",
  "apiKey": "your_laravel_api_key"
}
```

#### Database Settings
```json
"database": {
  "enabled": true,
  "dialect": "mysql",
  "host": "localhost",
  "port": 3306,
  "username": "armabattles",
  "password": "your_db_password",
  "database": "armabattles_stats"
}
```

**For PostgreSQL:**
```json
"database": {
  "enabled": true,
  "dialect": "postgresql",
  "host": "localhost",
  "port": 5432,
  "username": "armabattles",
  "password": "your_db_password",
  "database": "armabattles_stats"
}
```

**Note:** Set `dialect` to `"mysql"` or `"postgresql"` (or `"postgres"`). See [POSTGRESQL.md](POSTGRESQL.md) for PostgreSQL setup guide.

### 4. Setup Database

**For MySQL:**
```sql
CREATE DATABASE armabattles_stats CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER 'armabattles'@'localhost' IDENTIFIED BY 'your_password';
GRANT ALL PRIVILEGES ON armabattles_stats.* TO 'armabattles'@'localhost';
FLUSH PRIVILEGES;
```

**For PostgreSQL:**
```sql
CREATE DATABASE armabattles_stats;
CREATE USER armabattles WITH ENCRYPTED PASSWORD 'your_password';
GRANT ALL PRIVILEGES ON DATABASE armabattles_stats TO armabattles;
-- PostgreSQL 15+:
\c armabattles_stats
GRANT ALL ON SCHEMA public TO armabattles;
```

See [POSTGRESQL.md](POSTGRESQL.md) for detailed PostgreSQL setup.

Tables will be created automatically on first run.

### 5. Configure Arma Reforger Server

Add this to your Arma Reforger server startup command:
```bash
-logStats 30000
```

This enables player statistics logging.

## Usage

### Start the Collector

```bash
npm start
```

Or for development with auto-reload:
```bash
npm run dev
```

### Running as a Service (Linux)

Create systemd service file: `/etc/systemd/system/armabattles-stats.service`

```ini
[Unit]
Description=ArmaBattles Stats Collector
After=network.target mysql.service

[Service]
Type=simple
User=steam
WorkingDirectory=/home/steam/armabattles-stats
ExecStart=/usr/bin/node index.js
Restart=always
RestartSec=10

[Install]
WantedBy=multi-user.target
```

Enable and start:
```bash
sudo systemctl enable armabattles-stats
sudo systemctl start armabattles-stats
sudo systemctl status armabattles-stats
```

View logs:
```bash
sudo journalctl -u armabattles-stats -f
```

## Configuration

### Plugins

Enable/disable plugins in `config.json`:

#### DBLog
Logs basic player information to database.
```json
{
  "plugin": "DBLog",
  "disabled": false,
  "options": {
    "interval": 1
  }
}
```

#### LogParser
Parses server logs for game events.
```json
{
  "plugin": "LogParser",
  "disabled": false,
  "options": {
    "parseKills": true,
    "parseDeaths": true,
    "parseBasesCaptures": true,
    "parseConnections": true
  }
}
```

#### APISync
Syncs data to Laravel backend.
```json
{
  "plugin": "APISync",
  "disabled": false,
  "options": {
    "interval": 5,
    "syncPlayerStats": true,
    "syncKills": true,
    "syncServerStatus": true
  }
}
```

### Log Levels

Available log levels: `verbose`, `info`, `warn`, `error`

```json
"consoleLogLevel": "info",
"outputLogLevel": "info"
```

## Laravel API Integration

### Required API Endpoints

Your Laravel backend should implement these endpoints:

#### POST /api/player-stats
```json
{
  "player_id": 123,
  "player_name": "PlayerName",
  "uuid": "player-uuid",
  "total_playtime": 3600,
  "last_seen": "2025-02-04T10:00:00Z"
}
```

#### POST /api/kills
```json
{
  "killer": "PlayerA",
  "victim": "PlayerB",
  "weapon": "M16A2",
  "timestamp": 1738665600000,
  "server_id": 1
}
```

#### POST /api/kills/batch
```json
{
  "data": [
    { "killer": "...", "victim": "...", ... },
    { "killer": "...", "victim": "...", ... }
  ]
}
```

#### POST /api/server-status
```json
{
  "server_id": 1,
  "server_name": "ArmaBattles",
  "map": "Everon",
  "players": 32,
  "max_players": 64,
  "ping": 45,
  "timestamp": 1738665600000
}
```

### Authentication

Include API key in request headers:
```
Authorization: Bearer your_api_key
```

## Database Schema

### players
```sql
- id (INT, PRIMARY KEY)
- player_name (VARCHAR 255)
- ip_address (VARCHAR 45)
- uuid (VARCHAR 255, UNIQUE)
- be_guid (VARCHAR 255)
- first_seen (DATETIME)
- last_seen (DATETIME)
- total_playtime (INT, seconds)
```

### player_sessions
```sql
- id (INT, PRIMARY KEY)
- player_id (INT, FOREIGN KEY)
- session_start (DATETIME)
- session_end (DATETIME)
- duration (INT, seconds)
- ip_address (VARCHAR 45)
```

## Troubleshooting

### No log file found
- Verify `logDir` path in config
- Ensure Arma Reforger server is running
- Check server has created log files in `/profile/logs/logs_YYYY-MM-DD_HH-MM-SS/console.log`

### Database connection failed
- Verify MySQL is running
- Check database credentials
- Ensure database exists and user has permissions

### API requests failing
- Verify `baseUrl` and `apiKey` in config
- Check Laravel backend is accessible
- Review API endpoint implementations
- Check Laravel logs for errors

### Plugin not working
- Check plugin is enabled in config (`disabled: false`)
- Review console output for plugin mount messages
- Check log files in `./logs/` directory
- Verify plugin dependencies (e.g., database for DBLog)

## Development

### Creating Custom Plugins

Create a new file in `/plugins/YourPlugin.js`:

```javascript
class YourPlugin {
  constructor(app, options) {
    this.app = app;
    this.options = options;
    this.logger = app.logger;
  }

  async mount() {
    this.logger.info('YourPlugin mounted');
    
    // Listen to events
    this.app.on('kill', (data) => {
      this.logger.info('Kill event:', data);
    });
  }

  async unmount() {
    this.logger.info('YourPlugin unmounted');
  }
}

module.exports = YourPlugin;
```

Add to config:
```json
{
  "plugin": "YourPlugin",
  "disabled": false,
  "options": {}
}
```

### Available Events

- `logLine` - Raw log line from server
- `kill` - Player kill event
- `playerConnect` - Player joined
- `playerDisconnect` - Player left
- `baseCapture` - Base captured in Campaign mode
- `serverFPS` - Server FPS update
- `serverMemory` - Server memory update
- `serverPlayers` - Player count update

## Credits

Based on [ReforgerJS](https://github.com/ZSU-GG-Reforger/ReforgerJS) by ZSU-GG-Reforger  
Modified for ArmaBattles by Mikael Holmberg

## License

BSL-1.0 (Boost Software License)

Copyright notices and license from ReforgerJS are preserved as required by BSL-1.0.

## Support

For issues related to:
- **ArmaBattles integration:** Contact ArmaBattles support
- **ReforgerJS original features:** See [ReforgerJS repo](https://github.com/ZSU-GG-Reforger/ReforgerJS)
- **Arma Reforger server:** See [Bohemia Interactive Community](https://community.bistudio.com/)
