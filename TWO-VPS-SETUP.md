# Två-VPS Setup Guide - ArmaBattles Stats

Guide för att sätta upp ArmaBattles Stats med Arma Server på en VPS och Web Backend på en annan VPS.

## Översikt

**VPS 1 (Arma Server):** `arma.dindomain.se`
- Arma Reforger Dedicated Server
- Node.js Stats Collector
- Läser logs lokalt
- Skickar data över HTTP till VPS 2

**VPS 2 (Web Server):** `armabattles.se`
- Laravel Backend
- PostgreSQL/MySQL Databas
- API endpoints
- Web Dashboard

## Fördelar med Denna Setup

✅ **Separation of Concerns** - Gameserver påverkar inte webserver  
✅ **Skalbarhet** - Lägg till fler gameservrar enkelt  
✅ **Prestanda** - Gameserver får alla resurser för spelet  
✅ **Säkerhet** - Databas exponeras inte på gameserver  
✅ **Backup** - Webserver kan vara backup-ström om gameserver kraschar  

---

## Del 1: Setup VPS 2 (Web Server) FÖRST

Du måste sätta upp backend först så att gameservern har någonstans att skicka data.

### 1.1 Installera PostgreSQL på VPS 2

```bash
# SSH till VPS 2
ssh user@armabattles.se

# Installera PostgreSQL
sudo apt-get update
sudo apt-get install -y postgresql postgresql-contrib

# Starta service
sudo systemctl start postgresql
sudo systemctl enable postgresql
```

### 1.2 Konfigurera PostgreSQL för Extern Access

**OBS:** Endast om gameserver och webserver är olika VPS:er!

```bash
# Redigera postgresql.conf
sudo nano /etc/postgresql/*/main/postgresql.conf
```

Hitta och ändra:
```
listen_addresses = 'localhost'
```
Till:
```
listen_addresses = '*'
# Eller specifik IP: listen_addresses = 'localhost,ARMA_SERVER_IP'
```

```bash
# Redigera pg_hba.conf
sudo nano /etc/postgresql/*/main/pg_hba.conf
```

Lägg till (ersätt med faktisk Arma Server IP):
```
# Tillåt Arma Server VPS
host    armabattles_stats    armabattles    ARMA_SERVER_IP/32    md5
```

```bash
# Starta om PostgreSQL
sudo systemctl restart postgresql
```

### 1.3 Öppna Firewall Port för PostgreSQL

```bash
# UFW
sudo ufw allow from ARMA_SERVER_IP to any port 5432

# Eller öppna helt (mindre säkert)
sudo ufw allow 5432
```

### 1.4 Skapa Databas och Användare

```bash
sudo -u postgres psql
```

```sql
-- Skapa databas
CREATE DATABASE armabattles_stats;

-- Skapa användare
CREATE USER armabattles WITH ENCRYPTED PASSWORD 'säkert_lösenord_här';

-- Ge rättigheter
GRANT ALL PRIVILEGES ON DATABASE armabattles_stats TO armabattles;

-- PostgreSQL 15+ behöver schema privileges
\c armabattles_stats
GRANT ALL ON SCHEMA public TO armabattles;

\q
```

### 1.5 Testa Anslutning från Arma VPS

```bash
# Från VPS 1 (Arma Server)
psql -h armabattles.se -U armabattles -d armabattles_stats

# Om det fungerar:
\q
```

### 1.6 Installera Laravel Backend

```bash
# På VPS 2
cd /var/www
git clone <your-laravel-repo> armabattles
cd armabattles

# Installera dependencies
composer install
npm install

# Setup .env
cp .env.example .env
nano .env
```

**.env konfiguration:**
```env
DB_CONNECTION=pgsql
DB_HOST=127.0.0.1
DB_PORT=5432
DB_DATABASE=armabattles_stats
DB_USERNAME=armabattles
DB_PASSWORD=säkert_lösenord_här

# API settings
API_KEY=genereraEnLångSlumpmässigNyckelHär123456
```

```bash
# Generera app key
php artisan key:generate

# Kör migrations
php artisan migrate

# Skapa API token (spara denna!)
php artisan tinker
```

I tinker:
```php
$user = User::first(); // eller create admin user
$token = $user->createToken('arma-stats-collector')->plainTextToken;
echo $token;
exit
```

**Spara denna token!** Den behövs för VPS 1.

---

## Del 2: Setup VPS 1 (Arma Server)

### 2.1 Installera Node.js

```bash
# SSH till VPS 1 (Arma Server)
ssh user@arma.dindomain.se

# Installera Node.js
curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
sudo apt-get install -y nodejs

# Verifiera
node --version
npm --version
```

### 2.2 Installera ArmaBattles Stats Collector

```bash
cd ~
# Ladda upp eller git clone projektet
tar -xzf armabattles-stats.tar.gz
cd armabattles-stats

# Installera dependencies
npm install
```

### 2.3 Konfigurera för Remote Database och API

```bash
cp config.example.json config.json
nano config.json
```

**Viktiga konfigurationer:**

```json
{
  "server": {
    "id": 1,
    "name": "ArmaBattles Server #1",
    "host": "127.0.0.1",
    "queryPort": 2001,
    "rconPort": 2302,
    "rconPassword": "ditt_rcon_password",
    "logReaderMode": "tail",
    "logDir": "/home/steam/.local/share/ArmaReforgerServer/profile/logs"
  },
  "api": {
    "enabled": true,
    "baseUrl": "https://armabattles.se/api",
    "apiKey": "DIN_LARAVEL_API_TOKEN_FRÅN_STEG_1.6",
    "endpoints": {
      "playerStats": "/player-stats",
      "kills": "/kills",
      "deaths": "/deaths",
      "basesCaptures": "/bases-captured",
      "serverStatus": "/server-status"
    }
  },
  "database": {
    "enabled": true,
    "dialect": "postgresql",
    "host": "armabattles.se",
    "port": 5432,
    "username": "armabattles",
    "password": "säkert_lösenord_från_steg_1.4",
    "database": "armabattles_stats"
  },
  "plugins": [
    {
      "plugin": "DBLog",
      "disabled": false,
      "options": {
        "interval": 1
      }
    },
    {
      "plugin": "LogParser",
      "disabled": false,
      "options": {
        "parseKills": true,
        "parseDeaths": true,
        "parseBasesCaptures": true,
        "parseConnections": true
      }
    },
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
  ],
  "consoleLogLevel": "info",
  "outputLogLevel": "info"
}
```

**Notera:**
- `database.host` pekar på VPS 2: `"armabattles.se"`
- `api.baseUrl` pekar på VPS 2: `"https://armabattles.se/api"`
- Båda plugins är aktiverade för dubbel backup

### 2.4 Testa Anslutningarna

```bash
# Testa databas anslutning
psql -h armabattles.se -U armabattles -d armabattles_stats
\q

# Testa API endpoint
curl -X POST https://armabattles.se/api/server-status \
  -H "Authorization: Bearer DIN_API_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"server_id": 1, "players": 10, "max_players": 64}'
```

Om båda fungerar, fortsätt!

### 2.5 Starta Stats Collector

```bash
cd ~/armabattles-stats
npm start
```

Du bör se:
```
[INFO] Initializing ArmaBattles Stats Collector...
[INFO] PostgreSQL connection established
[INFO] API client initialized
[INFO] Plugin loaded: DBLog
[INFO] Plugin loaded: LogParser
[INFO] Plugin loaded: APISync
[INFO] ArmaBattles Stats Collector started successfully!
[INFO] Monitoring server: ArmaBattles Server #1
```

### 2.6 Setup som Service

```bash
sudo nano /etc/systemd/system/armabattles-stats.service
```

```ini
[Unit]
Description=ArmaBattles Stats Collector
After=network.target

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

```bash
sudo systemctl enable armabattles-stats
sudo systemctl start armabattles-stats
sudo systemctl status armabattles-stats
```

---

## Del 3: Verifiera att Allt Fungerar

### 3.1 På VPS 1 (Arma Server)

```bash
# Kolla logs
sudo journalctl -u armabattles-stats -f

# Du bör se:
# [INFO] Plugin loaded: APISync
# [VERBOSE] APISync: Sent 5 kill events
# [VERBOSE] APISync: Sent server status
```

### 3.2 På VPS 2 (Web Server)

```bash
# Kolla databas
psql -h localhost -U armabattles -d armabattles_stats
```

```sql
-- Se om data kommer in
SELECT COUNT(*) FROM players;
SELECT * FROM players LIMIT 10;

-- Kolla kills (om APISync skapar table)
SELECT COUNT(*) FROM kills;

\q
```

### 3.3 Kolla Laravel Logs

```bash
cd /var/www/armabattles
tail -f storage/logs/laravel.log

# Du bör se API requests:
# [2025-02-04 15:30:45] local.INFO: API Request received: /api/kills
```

---

## Alternativa Setups

### Setup A: Endast API (Ingen Lokal DB på VPS 1)

Om du INTE vill ha databas på Arma VPS:

**config.json på VPS 1:**
```json
"database": {
  "enabled": false
},
"api": {
  "enabled": true
}
```

Fördel: Enklare, mindre resurser på gameserver  
Nackdel: Om API är nere, förlorar du data

### Setup B: Lokal DB + API Sync

**config.json på VPS 1:**
```json
"database": {
  "enabled": true,
  "dialect": "postgresql",
  "host": "localhost",
  "port": 5432
},
"api": {
  "enabled": true,
  "baseUrl": "https://armabattles.se/api"
}
```

Installera PostgreSQL lokalt på VPS 1:
```bash
sudo apt-get install -y postgresql
```

Fördel: Backup om API är nere, snabbare queries  
Nackdel: Mer resurser, måste synka två databaser

### Setup C: Endast Lokal DB (Ingen API)

**config.json på VPS 1:**
```json
"database": {
  "enabled": true,
  "dialect": "postgresql",
  "host": "localhost"
},
"api": {
  "enabled": false
}
```

Sedan läs från databas direkt för webbsidan.

Fördel: Enklast, ingen API  
Nackdel: Måste exposera databas eller replikera data

---

## Säkerhet

### Firewall på VPS 2

```bash
# Tillåt endast från Arma Server IP
sudo ufw allow from ARMA_SERVER_IP to any port 5432
sudo ufw allow from ARMA_SERVER_IP to any port 443

# Blockera all annan access till PostgreSQL
sudo ufw deny 5432
```

### SSL för API

Använd HTTPS för API-anrop:
```json
"api": {
  "baseUrl": "https://armabattles.se/api"
}
```

Installera Let's Encrypt på VPS 2:
```bash
sudo apt-get install -y certbot python3-certbot-nginx
sudo certbot --nginx -d armabattles.se
```

### API Rate Limiting

I Laravel (`app/Http/Kernel.php`):
```php
'api' => [
    'throttle:60,1', // 60 requests per minute
    \Illuminate\Routing\Middleware\SubstituteBindings::class,
],
```

---

## Monitoring och Troubleshooting

### Kolla Anslutning mellan VPS:er

```bash
# Från VPS 1 (Arma)
ping armabattles.se
telnet armabattles.se 5432
telnet armabattles.se 443

# Test PostgreSQL
psql -h armabattles.se -U armabattles -d armabattles_stats -c "SELECT NOW()"

# Test API
curl -I https://armabattles.se/api/server-status
```

### Kolla Logs på VPS 1

```bash
sudo journalctl -u armabattles-stats -f --since "10 minutes ago"
```

Vanliga fel:
- `Connection refused` → Firewall blockerar
- `Authentication failed` → Fel lösenord/credentials
- `Timeout` → Nätverksproblem mellan VPS:er

### Kolla Laravel Logs på VPS 2

```bash
tail -f /var/www/armabattles/storage/logs/laravel.log
```

### Kolla PostgreSQL Connections

```bash
# På VPS 2
sudo -u postgres psql
```

```sql
-- Se aktiva anslutningar
SELECT * FROM pg_stat_activity WHERE datname = 'armabattles_stats';

-- Se anslutningar per IP
SELECT client_addr, COUNT(*) FROM pg_stat_activity 
WHERE datname = 'armabattles_stats' 
GROUP BY client_addr;
```

---

## Backup Strategi

### VPS 2 (Web Server)

```bash
# Daglig backup
cat > /root/backup-db.sh << 'EOF'
#!/bin/bash
DATE=$(date +%Y%m%d)
pg_dump -h localhost -U armabattles armabattles_stats | gzip > /backup/db-$DATE.sql.gz
# Behåll endast 7 dagar
find /backup -name "db-*.sql.gz" -mtime +7 -delete
EOF

chmod +x /root/backup-db.sh

# Lägg till i crontab
crontab -e
# Lägg till:
0 2 * * * /root/backup-db.sh
```

### VPS 1 (Arma Server)

Om du har lokal databas:
```bash
# Backup logs directory också
tar -czf /backup/arma-logs-$(date +%Y%m%d).tar.gz \
  /home/steam/.local/share/ArmaReforgerServer/profile/logs/
```

---

## Prestanda Tips

### Batch API Calls

APISync plugin buffrar redan data och skickar i batches var 5:e minut.

Öka interval för mindre belastning:
```json
{
  "plugin": "APISync",
  "options": {
    "interval": 10
  }
}
```

### Database Connection Pooling

PostgreSQL har redan connection pooling via `pg` driver.

Max connections i config på VPS 2:
```bash
sudo nano /etc/postgresql/*/main/postgresql.conf
```
```
max_connections = 100
```

### Nätverksoptimering

På båda VPS:er, öka TCP buffer:
```bash
sudo sysctl -w net.core.rmem_max=16777216
sudo sysctl -w net.core.wmem_max=16777216
```

---

## FAQ

**Q: Måste jag ha databas på båda VPS:erna?**  
A: Nej. Du kan välja Setup A (endast API) eller Setup B (lokal + API).

**Q: Vad händer om nätverket mellan VPS:erna är nere?**  
A: Om du har lokal databas (Setup B), fortsätter den logga. APISync kommer buffra och skicka när nätverk är uppe igen.

**Q: Kan jag ha flera Arma servrar som rapporterar till samma backend?**  
A: Ja! Sätt olika `server.id` i config på varje Arma VPS.

**Q: Hur mycket bandbredd använder detta?**  
A: Mycket lite. ~100-500 KB/timme beroende på aktivitet.

**Q: Kan jag använda MySQL istället för PostgreSQL?**  
A: Ja, byt bara `dialect` till `"mysql"` i config.

---

## Sammanfattning

**VPS 1 (Arma):**
- Stats Collector läser logs
- Skickar data till VPS 2 via API
- Kan också ha lokal DB som backup

**VPS 2 (Web):**
- Tar emot API calls
- Sparar i PostgreSQL
- Visar data på armabattles.se

**Kommunikation:**
- HTTP(S) för API (port 443)
- PostgreSQL om remote DB (port 5432)
- All data flödar från VPS 1 → VPS 2

Lycka till! 🎮🚀
