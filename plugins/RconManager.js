/**
 * RconManager Plugin
 * Provides RCON management features and command interface
 */

class RconManager {
  constructor(app, options) {
    this.app = app;
    this.options = options;
    this.logger = app.logger;
    this.rcon = null;

    // Track online players from RCON
    this.onlinePlayers = new Map();
    this.playerUpdateInterval = null;
  }

  async mount() {
    this.rcon = this.app.rconClient;

    if (!this.rcon || !this.rcon.isReady()) {
      this.logger.warn('RconManager: RCON client not available');
      return;
    }

    this.logger.info('RconManager plugin mounted');

    // Setup event listeners
    this.setupEventListeners();

    // Start periodic player list update
    if (this.options.trackPlayers !== false) {
      await this.updatePlayerList();
      this.playerUpdateInterval = setInterval(() => {
        this.updatePlayerList();
      }, (this.options.playerUpdateInterval || 60) * 1000);
    }

    // Register RCON command handlers for API
    this.registerCommands();
  }

  setupEventListeners() {
    // RCON server messages
    this.rcon.on('serverMessage', (data) => {
      this.logger.verbose(`RCON Message: ${data.message}`);
      this.app.emit('rconServerMessage', data);
    });

    // Player connect via RCON
    this.rcon.on('playerConnect', (message) => {
      this.logger.info(`RCON: Player connected - ${message}`);
      this.updatePlayerList();
    });

    // Player disconnect via RCON
    this.rcon.on('playerDisconnect', (message) => {
      this.logger.info(`RCON: Player disconnected - ${message}`);
      this.updatePlayerList();
    });

    // Chat messages via RCON
    this.rcon.on('chatMessage', (message) => {
      this.logger.verbose(`RCON Chat: ${message}`);
      this.app.emit('rconChat', { message, timestamp: new Date().toISOString() });
    });
  }

  /**
   * Update the player list from RCON
   */
  async updatePlayerList() {
    if (!this.rcon || !this.rcon.isReady()) return;

    try {
      const players = await this.rcon.getPlayers();

      // Clear old list
      this.onlinePlayers.clear();

      // Update with new data
      for (const player of players) {
        this.onlinePlayers.set(player.id, player);
      }

      this.app.emit('rconPlayersUpdated', {
        count: this.onlinePlayers.size,
        players: Array.from(this.onlinePlayers.values())
      });

      this.logger.verbose(`RconManager: Updated player list - ${this.onlinePlayers.size} players online`);
    } catch (error) {
      this.logger.error('RconManager: Failed to update player list:', error.message);
    }
  }

  /**
   * Register command handlers
   */
  registerCommands() {
    // Make commands available through app
    this.app.rconCommands = {
      // Player management
      getPlayers: () => this.getPlayers(),
      kickPlayer: (id, reason) => this.kickPlayer(id, reason),
      banPlayer: (id, minutes, reason) => this.banPlayer(id, minutes, reason),

      // Communication
      broadcast: (message) => this.broadcast(message),
      messagePlayer: (id, message) => this.messagePlayer(id, message),

      // Admin
      getBans: () => this.getBans(),
      removeBan: (index) => this.removeBan(index),

      // Server
      getMissions: () => this.getMissions(),
      sendRaw: (cmd) => this.sendRawCommand(cmd),

      // Status
      isConnected: () => this.isConnected()
    };

    this.logger.info('RconManager: Commands registered');
  }

  /**
   * Get online players
   */
  async getPlayers() {
    if (!this.rcon || !this.rcon.isReady()) {
      return { success: false, error: 'RCON not connected', players: [] };
    }

    try {
      const players = await this.rcon.getPlayers();
      return { success: true, players };
    } catch (error) {
      return { success: false, error: error.message, players: [] };
    }
  }

  /**
   * Kick a player
   */
  async kickPlayer(playerId, reason = 'Kicked by admin') {
    if (!this.rcon || !this.rcon.isReady()) {
      return { success: false, error: 'RCON not connected' };
    }

    try {
      const response = await this.rcon.kickPlayer(playerId, reason);
      this.logger.info(`RconManager: Kicked player ${playerId}: ${reason}`);

      // Sync to API
      this.syncAdminAction('KICK', playerId, reason);

      return { success: true, response };
    } catch (error) {
      return { success: false, error: error.message };
    }
  }

  /**
   * Ban a player
   */
  async banPlayer(playerId, minutes = 0, reason = 'Banned by admin') {
    if (!this.rcon || !this.rcon.isReady()) {
      return { success: false, error: 'RCON not connected' };
    }

    try {
      const response = await this.rcon.banPlayer(playerId, minutes, reason);
      this.logger.info(`RconManager: Banned player ${playerId} for ${minutes} minutes: ${reason}`);

      // Sync to API
      this.syncAdminAction('BAN', playerId, reason, { minutes });

      return { success: true, response };
    } catch (error) {
      return { success: false, error: error.message };
    }
  }

  /**
   * Broadcast message to all players
   */
  async broadcast(message) {
    if (!this.rcon || !this.rcon.isReady()) {
      return { success: false, error: 'RCON not connected' };
    }

    try {
      const response = await this.rcon.say(message);
      this.logger.info(`RconManager: Broadcast message: ${message}`);
      return { success: true, response };
    } catch (error) {
      return { success: false, error: error.message };
    }
  }

  /**
   * Send message to specific player
   */
  async messagePlayer(playerId, message) {
    if (!this.rcon || !this.rcon.isReady()) {
      return { success: false, error: 'RCON not connected' };
    }

    try {
      const response = await this.rcon.sayPlayer(playerId, message);
      this.logger.info(`RconManager: Message to player ${playerId}: ${message}`);
      return { success: true, response };
    } catch (error) {
      return { success: false, error: error.message };
    }
  }

  /**
   * Get ban list
   */
  async getBans() {
    if (!this.rcon || !this.rcon.isReady()) {
      return { success: false, error: 'RCON not connected', bans: [] };
    }

    try {
      const response = await this.rcon.getBans();
      return { success: true, bans: response };
    } catch (error) {
      return { success: false, error: error.message, bans: [] };
    }
  }

  /**
   * Remove a ban
   */
  async removeBan(banIndex) {
    if (!this.rcon || !this.rcon.isReady()) {
      return { success: false, error: 'RCON not connected' };
    }

    try {
      const response = await this.rcon.removeBan(banIndex);
      this.logger.info(`RconManager: Removed ban at index ${banIndex}`);
      return { success: true, response };
    } catch (error) {
      return { success: false, error: error.message };
    }
  }

  /**
   * Get mission list
   */
  async getMissions() {
    if (!this.rcon || !this.rcon.isReady()) {
      return { success: false, error: 'RCON not connected', missions: [] };
    }

    try {
      const response = await this.rcon.getMissions();
      return { success: true, missions: response };
    } catch (error) {
      return { success: false, error: error.message, missions: [] };
    }
  }

  /**
   * Send raw RCON command
   */
  async sendRawCommand(command) {
    if (!this.rcon || !this.rcon.isReady()) {
      return { success: false, error: 'RCON not connected' };
    }

    try {
      const response = await this.rcon.sendCommand(command);
      this.logger.verbose(`RconManager: Raw command '${command}' - Response: ${response}`);
      return { success: true, response };
    } catch (error) {
      return { success: false, error: error.message };
    }
  }

  /**
   * Check if RCON is connected
   */
  isConnected() {
    return this.rcon && this.rcon.isReady();
  }

  /**
   * Sync admin actions to API
   */
  async syncAdminAction(action, targetId, reason, extra = {}) {
    if (!this.app.apiClient) return;

    try {
      await this.app.apiClient.post('/admin-actions', {
        server_id: this.app.config.server.id,
        action_type: action,
        target_player_id: targetId,
        reason: reason,
        ...extra,
        timestamp: new Date().toISOString()
      });
    } catch (error) {
      this.logger.warn('RconManager: Failed to sync admin action:', error.message);
    }
  }

  async unmount() {
    if (this.playerUpdateInterval) {
      clearInterval(this.playerUpdateInterval);
    }

    this.onlinePlayers.clear();
    this.logger.info('RconManager plugin unmounted');
  }
}

module.exports = RconManager;
