# Quick Start - ArmaBattles Stats

Snabbguide för att komma igång på 10 minuter.

## 1. Installera Dependencies

```bash
# Node.js
curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
sudo apt-get install -y nodejs

# MySQL
sudo apt-get install -y mariadb-server
```

## 2. Sätt upp Databas

```bash
sudo mysql -u root -p
```

```sql
CREATE DATABASE armabattles_stats CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER 'armabattles'@'localhost' IDENTIFIED BY 'ditt_lösenord';
GRANT ALL PRIVILEGES ON armabattles_stats.* TO 'armabattles'@'localhost';
FLUSH PRIVILEGES;
EXIT;
```

## 3. Installera Applikationen

```bash
cd ~
git clone <repo-url> armabattles-stats
cd armabattles-stats
npm install
```

## 4. Konfigurera

```bash
cp config.example.json config.json
nano config.json
```

**Minsta konfiguration:**
```json
{
  "server": {
    "id": 1,
    "name": "Min Server",
    "host": "127.0.0.1",
    "queryPort": 2001,
    "logDir": "/home/steam/.local/share/ArmaReforgerServer/profile/logs"
  },
  "api": {
    "enabled": false
  },
  "database": {
    "enabled": true,
    "host": "localhost",
    "port": 3306,
    "username": "armabattles",
    "password": "ditt_lösenord",
    "database": "armabattles_stats"
  },
  "plugins": [
    {"plugin": "DBLog", "disabled": false, "options": {"interval": 1}},
    {"plugin": "LogParser", "disabled": false, "options": {"parseKills": true, "parseDeaths": true, "parseBasesCaptures": true, "parseConnections": true}}
  ],
  "consoleLogLevel": "info",
  "outputLogLevel": "info"
}
```

## 5. Starta

```bash
npm start
```

## 6. Verifiera

```bash
# I annat terminal-fönster
mysql -u armabattles -p armabattles_stats -e "SELECT * FROM players;"
```

## 7. Sätt upp som Service (Valfritt)

```bash
sudo nano /etc/systemd/system/armabattles-stats.service
```

```ini
[Unit]
Description=ArmaBattles Stats
After=network.target mysql.service

[Service]
Type=simple
User=steam
WorkingDirectory=/home/steam/armabattles-stats
ExecStart=/usr/bin/node index.js
Restart=always

[Install]
WantedBy=multi-user.target
```

```bash
sudo systemctl enable armabattles-stats
sudo systemctl start armabattles-stats
sudo systemctl status armabattles-stats
```

## ✅ Klart!

Applikationen samlar nu in statistik från din Arma Reforger server.

Se [README.md](README.md) för full dokumentation.  
Se [INSTALL.md](INSTALL.md) för detaljerad installationsguide.
