/**
 * PlayerStatsReader Plugin
 * Reads Arma Reforger player save files and tracks stat changes (kills, deaths, etc.)
 */

const fs = require('fs');
const path = require('path');

class PlayerStatsReader {
  constructor(app, options) {
    this.app = app;
    this.options = options;
    this.logger = app.logger;

    // Default save path
    this.savePath = options.savePath || '/home/steam/.config/ArmaReforgerServer/profile/.save/playersave';

    // Interval in seconds (default 10 seconds)
    this.interval = (options.interval || 10) * 1000;
    this.intervalTimer = null;

    // Cache of player stats for tracking changes
    this.playerStatsCache = new Map();

    // Stats index mapping (based on Arma Reforger schema)
    // Verified positions:
    this.statsSchema = {
      0: 'unknown_0',
      1: 'xp_base',           // Base XP (starts at 10000)
      2: 'playtime_seconds',  // Playtime in seconds
      3: 'unknown_3',
      4: 'unknown_4',
      5: 'deaths',            // Needs verification
      6: 'unknown_6',
      7: 'distance_traveled', // Distance in meters
      8: 'unknown_8',
      9: 'kills',             // VERIFIED: AI/Player kills
      10: 'score',            // Score/XP from kills
      11: 'unknown_11',
      12: 'unknown_12',
      13: 'unknown_13',
      14: 'unknown_14',
      15: 'unknown_15',
      32: 'sessions',         // Session count
    };
  }

  async mount() {
    this.logger.info('PlayerStatsReader plugin mounted');
    this.logger.info(`Monitoring save path: ${this.savePath}`);

    // Initial scan
    await this.scanPlayerFiles();

    // Start periodic scanning
    this.startInterval();
  }

  startInterval() {
    this.intervalTimer = setInterval(() => {
      this.scanPlayerFiles();
    }, this.interval);

    this.logger.verbose(`PlayerStatsReader: Scanning every ${this.options.interval || 10} seconds`);
  }

  async scanPlayerFiles() {
    try {
      if (!fs.existsSync(this.savePath)) {
        this.logger.warn(`Save path does not exist: ${this.savePath}`);
        return;
      }

      const files = fs.readdirSync(this.savePath);
      const playerFiles = files.filter(f => f.startsWith('PlayerData.') && f.endsWith('.json'));

      for (const file of playerFiles) {
        await this.processPlayerFile(file);
      }

    } catch (error) {
      this.logger.error('Error scanning player files:', error.message);
    }
  }

  async processPlayerFile(filename) {
    try {
      const filePath = path.join(this.savePath, filename);
      const data = fs.readFileSync(filePath, 'utf8');
      const playerData = JSON.parse(data);

      // Extract player UUID from filename
      // Format: PlayerData.{uuid}.json
      const uuidMatch = filename.match(/PlayerData\.(.+)\.json/);
      if (!uuidMatch) return;

      const playerUuid = uuidMatch[1];
      const stats = playerData.m_aStats || [];

      // Get previous stats from cache
      const prevStats = this.playerStatsCache.get(playerUuid);

      if (prevStats) {
        // Compare and detect changes
        this.detectChanges(playerUuid, prevStats, stats);
      } else {
        // First time seeing this player
        this.logger.info(`New player detected: ${playerUuid}`);
        this.logger.info(`Initial stats: kills=${stats[9] || 0}, score=${stats[10] || 0}, playtime=${Math.round(stats[2] || 0)}s`);
      }

      // Update cache
      this.playerStatsCache.set(playerUuid, [...stats]);

    } catch (error) {
      this.logger.error(`Error processing ${filename}:`, error.message);
    }
  }

  detectChanges(playerUuid, prevStats, newStats) {
    const changes = {};

    // Check for kill increase (position 9 - verified)
    const prevKills = prevStats[9] || 0;
    const newKills = newStats[9] || 0;

    if (newKills > prevKills) {
      const killsDelta = newKills - prevKills;
      changes.kills = { prev: prevKills, new: newKills, delta: killsDelta };

      this.logger.info(`Player ${playerUuid.substring(0, 8)}... got ${killsDelta} kill(s)! Total: ${newKills}`);

      // Emit kill event
      this.app.emit('playerKill', {
        playerUuid: playerUuid,
        kills: newKills,
        killsDelta: killsDelta,
        timestamp: Date.now()
      });
    }

    // Check for death increase (position 5 - needs verification)
    const prevDeaths = prevStats[5] || 0;
    const newDeaths = newStats[5] || 0;

    if (newDeaths > prevDeaths) {
      const deathsDelta = newDeaths - prevDeaths;
      changes.deaths = { prev: prevDeaths, new: newDeaths, delta: deathsDelta };

      this.logger.info(`Player ${playerUuid.substring(0, 8)}... died ${deathsDelta} time(s)! Total: ${newDeaths}`);

      // Emit death event
      this.app.emit('playerDeath', {
        playerUuid: playerUuid,
        deaths: newDeaths,
        deathsDelta: deathsDelta,
        timestamp: Date.now()
      });
    }

    // Check playtime change
    const prevPlaytime = prevStats[2] || 0;
    const newPlaytime = newStats[2] || 0;

    if (newPlaytime > prevPlaytime + 60) { // Only log if >1 minute change
      changes.playtime = { prev: prevPlaytime, new: newPlaytime };
    }

    // Emit general stats update if there were significant changes
    if (Object.keys(changes).length > 0) {
      this.app.emit('playerStatsUpdate', {
        playerUuid: playerUuid,
        stats: this.parseStats(newStats),
        changes: changes,
        rawStats: newStats,
        timestamp: Date.now()
      });
    }
  }

  parseStats(statsArray) {
    return {
      xp: statsArray[1] || 0,
      playtime: statsArray[2] || 0,
      deaths: statsArray[5] || 0,
      distanceTraveled: statsArray[7] || 0,
      kills: statsArray[9] || 0,       // Position 9 = kills (verified)
      score: statsArray[10] || 0,      // Position 10 = score from kills
      sessions: statsArray[32] || 0,
      // Raw array for debugging
      raw: statsArray
    };
  }

  // Method to get current stats for a player
  getPlayerStats(playerUuid) {
    const stats = this.playerStatsCache.get(playerUuid);
    if (!stats) return null;
    return this.parseStats(stats);
  }

  // Method to get all tracked players
  getAllPlayers() {
    const players = [];
    for (const [uuid, stats] of this.playerStatsCache) {
      players.push({
        uuid: uuid,
        stats: this.parseStats(stats)
      });
    }
    return players;
  }

  async unmount() {
    if (this.intervalTimer) {
      clearInterval(this.intervalTimer);
    }
    this.logger.info('PlayerStatsReader plugin unmounted');
  }
}

module.exports = PlayerStatsReader;
