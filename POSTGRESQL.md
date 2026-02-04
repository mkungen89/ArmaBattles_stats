# PostgreSQL Installation Guide

Guide för att använda PostgreSQL istället för MySQL med ArmaBattles Stats.

## Installation av PostgreSQL

### Ubuntu/Debian

```bash
# Installera PostgreSQL
sudo apt-get update
sudo apt-get install -y postgresql postgresql-contrib

# Starta och aktivera service
sudo systemctl start postgresql
sudo systemctl enable postgresql
```

### Verifiera installation

```bash
sudo -u postgres psql --version
```

## Konfigurera PostgreSQL

### 1. Skapa Databas och Användare

```bash
# Logga in som postgres användare
sudo -u postgres psql
```

I PostgreSQL-prompten:

```sql
-- Skapa databas
CREATE DATABASE armabattles_stats;

-- Skapa användare
CREATE USER armabattles WITH ENCRYPTED PASSWORD 'ditt_lösenord_här';

-- Ge rättigheter
GRANT ALL PRIVILEGES ON DATABASE armabattles_stats TO armabattles;

-- PostgreSQL 15+ behöver också schema privileges
\c armabattles_stats
GRANT ALL ON SCHEMA public TO armabattles;

-- Exit
\q
```

### 2. Tillåt Lokal Anslutning (om behövs)

Redigera pg_hba.conf:

```bash
sudo nano /etc/postgresql/*/main/pg_hba.conf
```

Lägg till eller ändra:

```
# IPv4 local connections:
host    armabattles_stats    armabattles    127.0.0.1/32    md5
```

Starta om PostgreSQL:

```bash
sudo systemctl restart postgresql
```

### 3. Testa Anslutning

```bash
psql -h localhost -U armabattles -d armabattles_stats
# Ange lösenord när promptad
```

Om det fungerar, skriv `\q` för att avsluta.

## Konfigurera ArmaBattles Stats för PostgreSQL

### 1. Installera pg driver

```bash
cd ~/armabattles-stats
npm install
```

`pg` (PostgreSQL driver) är redan inkluderad i `package.json`.

### 2. Uppdatera config.json

```bash
nano config.json
```

Ändra database-sektionen:

```json
"database": {
  "enabled": true,
  "dialect": "postgresql",
  "host": "localhost",
  "port": 5432,
  "username": "armabattles",
  "password": "ditt_lösenord",
  "database": "armabattles_stats"
}
```

**Viktiga detaljer:**
- `dialect` måste vara `"postgresql"` eller `"postgres"`
- `port` är `5432` för PostgreSQL (inte 3306)

### 3. Starta Applikationen

```bash
npm start
```

Applikationen kommer automatiskt att:
- Detektera PostgreSQL
- Skapa tabeller med PostgreSQL-syntax
- Använda PostgreSQL-specifika features (SERIAL, RETURNING, etc.)

## Skillnader Mellan MySQL och PostgreSQL

### Auto-Increment IDs
- **MySQL:** `INT AUTO_INCREMENT`
- **PostgreSQL:** `SERIAL` eller `BIGSERIAL`

### ON DUPLICATE KEY UPDATE
- **MySQL:** `ON DUPLICATE KEY UPDATE`
- **PostgreSQL:** `ON CONFLICT ... DO UPDATE`

### Timestamps
- **MySQL:** `DATETIME`, `ON UPDATE CURRENT_TIMESTAMP`
- **PostgreSQL:** `TIMESTAMP`, requires trigger for auto-update

### Placeholder Syntax
- **MySQL:** `?` för parametrar
- **PostgreSQL:** `$1`, `$2`, `$3` för parametrar

**Database.js modulen hanterar alla dessa skillnader automatiskt!**

## Verifiera Installation

### 1. Kolla Tabeller

```bash
psql -h localhost -U armabattles -d armabattles_stats
```

```sql
-- Lista tabeller
\dt

-- Visa table struktur
\d players
\d player_sessions

-- Visa data
SELECT * FROM players LIMIT 10;

-- Räkna players
SELECT COUNT(*) FROM players;

-- Exit
\q
```

### 2. Kolla Applikations Loggar

```bash
# Om du kör som service
sudo journalctl -u armabattles-stats -f

# Eller kolla log filer
tail -f ~/armabattles-stats/logs/*.log
```

Du bör se:
```
[INFO] PostgreSQL connection established
[VERBOSE] DBLog: Tables created/verified
```

## Backup och Återställning

### Backup

```bash
# Full backup
pg_dump -h localhost -U armabattles armabattles_stats > backup-$(date +%Y%m%d).sql

# Komprimerad backup
pg_dump -h localhost -U armabattles armabattles_stats | gzip > backup-$(date +%Y%m%d).sql.gz
```

### Återställning

```bash
# Från vanlig SQL
psql -h localhost -U armabattles armabattles_stats < backup-20250204.sql

# Från komprimerad
gunzip -c backup-20250204.sql.gz | psql -h localhost -U armabattles armabattles_stats
```

## Prestanda Optimering

### Index för stora databaser

Om du har många spelare (100k+), lägg till dessa index:

```sql
-- Snabbare UUID lookups
CREATE INDEX CONCURRENTLY idx_players_uuid_hash ON players USING hash (uuid);

-- Snabbare time-based queries
CREATE INDEX CONCURRENTLY idx_sessions_time_range ON player_sessions (session_start, session_end);

-- Partial index för aktiva sessioner
CREATE INDEX CONCURRENTLY idx_active_sessions ON player_sessions (player_id) WHERE session_end IS NULL;
```

### Autovacuum

PostgreSQL använder autovacuum för att hålla databasen optimal. Kontrollera att det är aktiverat:

```sql
SHOW autovacuum;  -- Ska vara 'on'
```

## Migrera från MySQL till PostgreSQL

Om du redan har data i MySQL och vill migrera:

### 1. Exportera från MySQL

```bash
mysqldump -u armabattles -p armabattles_stats > mysql_export.sql
```

### 2. Konvertera SQL

Du kan använda verktyg som `pgloader`:

```bash
# Installera pgloader
sudo apt-get install -y pgloader

# Skapa konverteringsfil
cat > migrate.load << 'EOF'
LOAD DATABASE
     FROM mysql://armabattles:password@localhost/armabattles_stats
     INTO postgresql://armabattles:password@localhost/armabattles_stats
     WITH include no drop, create tables, create indexes
     SET work_mem to '16MB', maintenance_work_mem to '512 MB';
EOF

# Kör migrering
pgloader migrate.load
```

### 3. Manuell konvertering

Eller konvertera manuellt:

```bash
# Fixa AUTO_INCREMENT -> SERIAL
sed 's/INT AUTO_INCREMENT/SERIAL/g' mysql_export.sql > postgres_import.sql

# Fixa ENGINE och CHARSET
sed 's/ENGINE=InnoDB DEFAULT CHARSET=utf8mb4//g' postgres_import.sql > postgres_clean.sql

# Importera
psql -h localhost -U armabattles armabattles_stats < postgres_clean.sql
```

## Troubleshooting

### Problem: "password authentication failed"

**Lösning:**
```bash
# Kontrollera pg_hba.conf
sudo nano /etc/postgresql/*/main/pg_hba.conf

# Se till att du har:
host    armabattles_stats    armabattles    127.0.0.1/32    md5

# Starta om
sudo systemctl restart postgresql
```

### Problem: "database does not exist"

**Lösning:**
```bash
sudo -u postgres psql
CREATE DATABASE armabattles_stats;
\q
```

### Problem: "relation already exists"

Detta är OK! Det betyder att tabellerna redan är skapade.

### Problem: "permission denied for schema public"

**Lösning (PostgreSQL 15+):**
```bash
sudo -u postgres psql armabattles_stats
GRANT ALL ON SCHEMA public TO armabattles;
\q
```

## Support

- PostgreSQL Dokumentation: https://www.postgresql.org/docs/
- ArmaBattles Issues: [GitHub link]

## MySQL vs PostgreSQL - Vilken ska jag välja?

**Använd MySQL om:**
- ✅ Du redan använder MySQL/MariaDB
- ✅ Laravel backend använder MySQL
- ✅ Du vill ha enklare setup
- ✅ Du har begränsade resurser

**Använd PostgreSQL om:**
- ✅ Du behöver bättre prestanda med stora datamängder
- ✅ Du vill ha mer avancerade features
- ✅ Du planerar komplex dataanalys
- ✅ Du föredrar open source compliance

**Båda fungerar lika bra för ArmaBattles Stats!** 🎮
