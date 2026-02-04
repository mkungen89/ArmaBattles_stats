/**
 * APISync Plugin
 * Syncs statistics to ArmaBattles Laravel backend
 */

class APISync {
  constructor(app, options) {
    this.app = app;
    this.options = options;
    this.logger = app.logger;
    this.apiClient = app.apiClient;
    
    this.interval = (options.interval || 5) * 60 * 1000; // Convert minutes to ms
    this.intervalTimer = null;
    
    // Buffers for batch sending
    this.killBuffer = [];
    this.statsBuffer = new Map();
  }

  async mount() {
    if (!this.apiClient) {
      this.logger.warn('APISync: API client not enabled, plugin disabled');
      return;
    }

    this.logger.info('APISync plugin mounted');
    
    // Listen to events
    if (this.options.syncKills) {
      this.app.on('kill', (data) => this.handleKill(data));
    }
    
    if (this.options.syncPlayerStats) {
      this.app.on('playerDisconnect', (data) => this.handlePlayerDisconnect(data));
    }
    
    if (this.options.syncServerStatus) {
      this.startStatusSync();
    }
    
    // Start periodic sync
    this.startInterval();
  }

  handleKill(killData) {
    // Add to buffer
    this.killBuffer.push({
      killer: killData.killer,
      victim: killData.victim,
      weapon: killData.weapon,
      timestamp: killData.timestamp,
      server_id: this.app.config.server.id
    });

    // If buffer is large, flush immediately
    if (this.killBuffer.length >= 10) {
      this.flushKills();
    }
  }

  async handlePlayerDisconnect(data) {
    try {
      // Get player stats from database
      const players = await this.app.database.select('players', {
        player_name: data.playerName
      });

      if (players.length > 0) {
        const player = players[0];
        
        // Send stats to API
        await this.apiClient.sendPlayerStats(player.id, {
          player_name: player.player_name,
          uuid: player.uuid,
          total_playtime: player.total_playtime,
          last_seen: player.last_seen
        });

        this.logger.verbose(`Synced player stats for: ${player.player_name}`);
      }
      
    } catch (error) {
      this.logger.error('APISync: Error syncing player stats:', error.message);
    }
  }

  async flushKills() {
    if (this.killBuffer.length === 0) return;

    try {
      const kills = [...this.killBuffer];
      this.killBuffer = [];

      await this.apiClient.batchSend('/kills', kills);
      
      this.logger.info(`APISync: Sent ${kills.length} kill events`);
      
    } catch (error) {
      this.logger.error('APISync: Failed to flush kills:', error.message);
      // Put them back in buffer to retry
      this.killBuffer = [...this.killBuffer, ...kills];
    }
  }

  async syncServerStatus() {
    try {
      const query = await this.app.serverQuery.query();
      
      if (query) {
        await this.apiClient.sendServerStatus({
          server_id: this.app.config.server.id,
          server_name: query.name,
          map: query.map,
          players: query.players,
          max_players: query.maxPlayers,
          ping: query.ping,
          timestamp: query.timestamp
        });

        this.logger.verbose('APISync: Sent server status');
      }
      
    } catch (error) {
      this.logger.error('APISync: Error syncing server status:', error.message);
    }
  }

  startInterval() {
    this.intervalTimer = setInterval(() => {
      this.flushKills();
    }, this.interval);
    
    this.logger.verbose(`APISync: Started sync interval (${this.options.interval} minutes)`);
  }

  startStatusSync() {
    // Sync server status every 2 minutes
    setInterval(() => {
      this.syncServerStatus();
    }, 2 * 60 * 1000);
  }

  async unmount() {
    // Flush any remaining data
    await this.flushKills();
    
    if (this.intervalTimer) {
      clearInterval(this.intervalTimer);
    }
    
    this.logger.info('APISync plugin unmounted');
  }
}

module.exports = APISync;
