/**
 * DBLog Plugin
 * Logs basic player information to database
 */

class DBLog {
  constructor(app, options) {
    this.app = app;
    this.options = options;
    this.logger = app.logger;
    this.database = app.database;
    
    this.interval = (options.interval || 1) * 60 * 1000; // Convert minutes to ms
    this.intervalTimer = null;
    
    this.playerCache = new Map();
  }

  async mount() {
    if (!this.database) {
      this.logger.warn('DBLog: Database not enabled, plugin disabled');
      return;
    }

    await this.createTables();
    
    this.logger.info('DBLog plugin mounted');
    
    // Listen for player events
    this.app.on('playerConnect', (data) => this.handlePlayerConnect(data));
    this.app.on('playerDisconnect', (data) => this.handlePlayerDisconnect(data));
    
    // Start periodic player data sync
    this.startInterval();
  }

  async createTables() {
    try {
      const isPostgres = this.database.type === 'postgresql' || this.database.type === 'postgres';
      
      if (isPostgres) {
        // PostgreSQL table definitions
        await this.database.query(`
          CREATE TABLE IF NOT EXISTS players (
            id SERIAL PRIMARY KEY,
            player_name VARCHAR(255) NOT NULL,
            ip_address VARCHAR(45),
            uuid VARCHAR(255) UNIQUE,
            be_guid VARCHAR(255),
            first_seen TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            last_seen TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            total_playtime INTEGER DEFAULT 0
          )
        `);
        
        await this.database.query(`
          CREATE INDEX IF NOT EXISTS idx_uuid ON players(uuid)
        `);
        
        await this.database.query(`
          CREATE INDEX IF NOT EXISTS idx_be_guid ON players(be_guid)
        `);
        
        await this.database.query(`
          CREATE INDEX IF NOT EXISTS idx_name ON players(player_name)
        `);

        await this.database.query(`
          CREATE TABLE IF NOT EXISTS player_sessions (
            id SERIAL PRIMARY KEY,
            player_id INTEGER REFERENCES players(id) ON DELETE CASCADE,
            session_start TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            session_end TIMESTAMP,
            duration INTEGER,
            ip_address VARCHAR(45)
          )
        `);
        
        await this.database.query(`
          CREATE INDEX IF NOT EXISTS idx_player ON player_sessions(player_id)
        `);
        
        await this.database.query(`
          CREATE INDEX IF NOT EXISTS idx_session_start ON player_sessions(session_start)
        `);
        
      } else {
        // MySQL table definitions
        await this.database.query(`
          CREATE TABLE IF NOT EXISTS players (
            id INT AUTO_INCREMENT PRIMARY KEY,
            player_name VARCHAR(255) NOT NULL,
            ip_address VARCHAR(45),
            uuid VARCHAR(255) UNIQUE,
            be_guid VARCHAR(255),
            first_seen DATETIME DEFAULT CURRENT_TIMESTAMP,
            last_seen DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
            total_playtime INT DEFAULT 0,
            INDEX idx_uuid (uuid),
            INDEX idx_be_guid (be_guid),
            INDEX idx_name (player_name)
          ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
        `);

        await this.database.query(`
          CREATE TABLE IF NOT EXISTS player_sessions (
            id INT AUTO_INCREMENT PRIMARY KEY,
            player_id INT,
            session_start DATETIME DEFAULT CURRENT_TIMESTAMP,
            session_end DATETIME,
            duration INT,
            ip_address VARCHAR(45),
            FOREIGN KEY (player_id) REFERENCES players(id) ON DELETE CASCADE,
            INDEX idx_player (player_id),
            INDEX idx_session_start (session_start)
          ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
        `);
      }

      this.logger.verbose('DBLog: Tables created/verified');
      
    } catch (error) {
      this.logger.error('DBLog: Failed to create tables:', error.message);
      throw error;
    }
  }

  async handlePlayerConnect(data) {
    try {
      const { playerName, timestamp } = data;
      
      // Store in cache for session tracking
      this.playerCache.set(playerName, {
        connectTime: timestamp,
        name: playerName
      });

      // Upsert player record
      await this.database.upsert('players', {
        player_name: playerName,
        last_seen: new Date(timestamp)
      }, ['player_name']);

      this.logger.verbose(`Player connected: ${playerName}`);
      
    } catch (error) {
      this.logger.error('DBLog: Error handling player connect:', error.message);
    }
  }

  async handlePlayerDisconnect(data) {
    try {
      const { playerName, timestamp } = data;
      
      // Get connect time from cache
      const cached = this.playerCache.get(playerName);
      
      if (cached) {
        const duration = Math.floor((timestamp - cached.connectTime) / 1000); // seconds
        
        // Get player ID
        const players = await this.database.select('players', { player_name: playerName });
        
        if (players.length > 0) {
          const playerId = players[0].id;
          
          // Insert session record
          await this.database.insert('player_sessions', {
            player_id: playerId,
            session_start: new Date(cached.connectTime),
            session_end: new Date(timestamp),
            duration: duration
          });

          // Update total playtime
          await this.database.query(
            'UPDATE players SET total_playtime = total_playtime + ? WHERE id = ?',
            [duration, playerId]
          );
        }
        
        this.playerCache.delete(playerName);
      }

      this.logger.verbose(`Player disconnected: ${playerName}`);
      
    } catch (error) {
      this.logger.error('DBLog: Error handling player disconnect:', error.message);
    }
  }

  startInterval() {
    this.intervalTimer = setInterval(() => {
      this.syncPlayers();
    }, this.interval);
    
    this.logger.verbose(`DBLog: Started interval (${this.options.interval} minutes)`);
  }

  async syncPlayers() {
    try {
      // Query server for current players
      const serverQuery = await this.app.serverQuery.query();
      
      if (serverQuery && serverQuery.playersList) {
        for (const player of serverQuery.playersList) {
          await this.database.upsert('players', {
            player_name: player.name,
            last_seen: new Date()
          }, ['player_name']);
        }
        
        this.logger.verbose(`DBLog: Synced ${serverQuery.playersList.length} players`);
      }
      
    } catch (error) {
      this.logger.error('DBLog: Error syncing players:', error.message);
    }
  }

  async unmount() {
    if (this.intervalTimer) {
      clearInterval(this.intervalTimer);
    }
    this.logger.info('DBLog plugin unmounted');
  }
}

module.exports = DBLog;
