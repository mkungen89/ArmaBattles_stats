# Installation Guide - ArmaBattles Stats Collector

Detta är en steg-för-steg guide för att installera och konfigurera ArmaBattles Stats Collector på din Arma Reforger server.

## Förutsättningar

- Ubuntu Server 20.04+ eller annan Linux-distribution
- Arma Reforger Dedicated Server installerad och fungerande
- MySQL/MariaDB databas
- Node.js 18.x eller senare
- SSH-åtkomst till servern

## Steg 1: Installera Node.js

```bash
# Lägg till NodeSource repository
curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -

# Installera Node.js
sudo apt-get install -y nodejs

# Verifiera installation
node --version
npm --version
```

## Steg 2: Installera MySQL/MariaDB (om ej redan installerat)

```bash
# Installera MariaDB
sudo apt-get update
sudo apt-get install -y mariadb-server

# Säkra installationen
sudo mysql_secure_installation

# Starta MariaDB
sudo systemctl start mariadb
sudo systemctl enable mariadb
```

## Steg 3: Skapa Databas och Användare

```bash
# Logga in i MySQL
sudo mysql -u root -p
```

I MySQL-prompten:
```sql
CREATE DATABASE armabattles_stats CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER 'armabattles'@'localhost' IDENTIFIED BY 'ditt_lösenord_här';
GRANT ALL PRIVILEGES ON armabattles_stats.* TO 'armabattles'@'localhost';
FLUSH PRIVILEGES;
EXIT;
```

## Steg 4: Ladda Ner och Installera ArmaBattles Stats

```bash
# Gå till hemkatalogen (eller valfri plats)
cd ~

# Klona eller kopiera projektet
# (Ersätt med din faktiska git URL när du pushat till GitHub)
git clone https://github.com/your-username/armabattles-stats.git
cd armabattles-stats

# Installera dependencies
npm install
```

## Steg 5: Konfigurera Applikationen

### 5.1 Kopiera config template
```bash
cp config.example.json config.json
```

### 5.2 Redigera config.json
```bash
nano config.json
```

Uppdatera följande värden:

#### Server inställningar
```json
"server": {
  "id": 1,
  "name": "ArmaBattles Server #1",
  "host": "DIN_SERVER_IP",
  "queryPort": 2001,
  "rconPort": 2302,
  "rconPassword": "ditt_rcon_lösenord",
  "logReaderMode": "tail",
  "logDir": "/home/steam/.local/share/ArmaReforgerServer/profile/logs"
}
```

**OBS:** Ändra `logDir` till din faktiska log-sökväg. Hitta den genom:
```bash
# Om du kör servern som steam-användare
ls -la /home/steam/.local/share/ArmaReforgerServer/profile/logs/

# Eller hitta din profile path från server config
cat /path/to/server/config.json | grep profile
```

#### Databas inställningar
```json
"database": {
  "enabled": true,
  "host": "localhost",
  "port": 3306,
  "username": "armabattles",
  "password": "ditt_lösenord_här",
  "database": "armabattles_stats"
}
```

#### API inställningar (För Laravel backend)
```json
"api": {
  "enabled": true,
  "baseUrl": "https://armabattles.se/api",
  "apiKey": "din_api_nyckel_från_laravel"
}
```

**Om du inte har Laravel backend än:**
```json
"api": {
  "enabled": false
}
```

Spara och stäng (Ctrl+X, Y, Enter i nano)

## Steg 6: Konfigurera Arma Reforger Server

Lägg till `-logStats 30000` till din server startup command.

Exempel startup script:
```bash
#!/bin/bash
cd /home/steam/arma-reforger
./ArmaReforgerServer \
  -config /home/steam/config.json \
  -profile ArmaReforgerServer \
  -maxFPS 60 \
  -logStats 30000
```

Starta om Arma Reforger servern.

## Steg 7: Testa Applikationen

```bash
cd ~/armabattles-stats
npm start
```

Du bör se:
```
[INFO] Initializing ArmaBattles Stats Collector...
[INFO] Database connected successfully
[INFO] API client initialized
[INFO] Plugin loaded: DBLog
[INFO] Plugin loaded: LogParser
[INFO] Plugin loaded: APISync
[INFO] ArmaBattles Stats Collector started successfully!
[INFO] Monitoring server: ArmaBattles Server #1
```

Om allt fungerar, stoppa med Ctrl+C och fortsätt till nästa steg.

## Steg 8: Sätt upp som Systemd Service

### 8.1 Skapa service-fil
```bash
sudo nano /etc/systemd/system/armabattles-stats.service
```

Innehåll:
```ini
[Unit]
Description=ArmaBattles Stats Collector
After=network.target mysql.service
Wants=mysql.service

[Service]
Type=simple
User=steam
WorkingDirectory=/home/steam/armabattles-stats
ExecStart=/usr/bin/node /home/steam/armabattles-stats/index.js
Restart=always
RestartSec=10
StandardOutput=append:/home/steam/armabattles-stats/logs/service.log
StandardError=append:/home/steam/armabattles-stats/logs/service.log

# Environment
Environment=NODE_ENV=production

[Install]
WantedBy=multi-user.target
```

**OBS:** Ändra `User` och `WorkingDirectory` om du installerat någon annanstans.

### 8.2 Aktivera och starta service
```bash
# Skapa logs directory
mkdir -p ~/armabattles-stats/logs

# Reload systemd
sudo systemctl daemon-reload

# Aktivera service (startar automatiskt vid boot)
sudo systemctl enable armabattles-stats

# Starta service
sudo systemctl start armabattles-stats

# Kontrollera status
sudo systemctl status armabattles-stats
```

### 8.3 Användbara kommandon
```bash
# Starta
sudo systemctl start armabattles-stats

# Stoppa
sudo systemctl stop armabattles-stats

# Starta om
sudo systemctl restart armabattles-stats

# Status
sudo systemctl status armabattles-stats

# Visa loggar (live)
sudo journalctl -u armabattles-stats -f

# Visa senaste 100 rader
sudo journalctl -u armabattles-stats -n 100
```

## Steg 9: Verifiera att det Fungerar

### 9.1 Kolla loggar
```bash
sudo journalctl -u armabattles-stats -f
```

### 9.2 Kolla databas
```bash
mysql -u armabattles -p armabattles_stats

# I MySQL:
SHOW TABLES;
SELECT * FROM players LIMIT 10;
SELECT COUNT(*) FROM players;
EXIT;
```

### 9.3 Testa genom att spela
1. Anslut till din Arma Reforger server
2. Spela i några minuter
3. Kolla logs och databas igen

## Steg 10: Laravel Backend Integration (Valfritt)

Om du har ArmaBattles Laravel backend:

### 10.1 Skapa API endpoints i Laravel

```php
// routes/api.php
Route::middleware('auth:sanctum')->group(function () {
    Route::post('/player-stats', [PlayerStatsController::class, 'store']);
    Route::post('/kills', [KillController::class, 'store']);
    Route::post('/kills/batch', [KillController::class, 'batchStore']);
    Route::post('/server-status', [ServerStatusController::class, 'store']);
});
```

### 10.2 Generera API key i Laravel

```bash
php artisan tinker

# I tinker:
$user = User::find(1); // Eller din admin user
$token = $user->createToken('armabattles-stats')->plainTextToken;
echo $token;
exit
```

### 10.3 Uppdatera config.json med API key

```bash
nano ~/armabattles-stats/config.json
```

Uppdatera:
```json
"api": {
  "enabled": true,
  "baseUrl": "https://armabattles.se/api",
  "apiKey": "DIN_GENERERADE_TOKEN"
}
```

### 10.4 Starta om service
```bash
sudo systemctl restart armabattles-stats
```

## Troubleshooting

### Problem: "No log file found"
**Lösning:**
```bash
# Kontrollera att Arma server är igång
systemctl status arma-reforger  # eller ditt service namn

# Kontrollera log directory
ls -la /home/steam/.local/share/ArmaReforgerServer/profile/logs/

# Det ska finnas en folder typ "logs_2025-02-04_10-30-45"
# med console.log inuti
```

### Problem: "Database connection failed"
**Lösning:**
```bash
# Testa anslutning manuellt
mysql -u armabattles -p armabattles_stats

# Om det inte fungerar, kolla användare och rättigheter
sudo mysql -u root -p
SHOW GRANTS FOR 'armabattles'@'localhost';
```

### Problem: "API requests failing"
**Lösning:**
- Kontrollera att Laravel backend är igång
- Testa API endpoint manuellt:
```bash
curl -X POST https://armabattles.se/api/server-status \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"server_id": 1, "players": 10}'
```

### Problem: Service startar inte
**Lösning:**
```bash
# Kolla detaljerade logs
sudo journalctl -u armabattles-stats -n 50

# Testa köra manuellt för att se fel
cd ~/armabattles-stats
npm start
```

## Underhåll

### Uppdatera applikationen
```bash
cd ~/armabattles-stats
git pull
npm install
sudo systemctl restart armabattles-stats
```

### Rensa gamla loggar
```bash
# Radera loggar äldre än 30 dagar
find ~/armabattles-stats/logs/ -name "*.log" -mtime +30 -delete
```

### Backup databas
```bash
mysqldump -u armabattles -p armabattles_stats > backup-$(date +%Y%m%d).sql
```

## Support

- GitHub Issues: [länk till ditt repo]
- Discord: [din discord]
- Email: [din email]

## Nästa Steg

När allt fungerar:
1. ✅ Konfigurera Laravel backend endpoints
2. ✅ Skapa dashboard på armabattles.se
3. ✅ Lägg till fler custom plugins efter behov
4. ✅ Övervaka prestanda och optimera

Lycka till! 🎮
