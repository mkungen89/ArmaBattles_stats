/**
 * ServerStatsMonitor Plugin
 * Monitors the main Arma Reforger server.log for FPS and memory stats
 */

const fs = require('fs');
const { Tail } = require('tail');

class ServerStatsMonitor {
  constructor(app, options) {
    this.app = app;
    this.options = options;
    this.logger = app.logger;

    // Store latest stats
    this.latestStats = {
      fps: null,
      memory: null,
      players: null,
      ai: null,
      lastUpdate: null
    };

    // Regex patterns for parsing server.log stats
    this.patterns = {
      fps: /FPS:\s*(\d+\.?\d*)/i,
      memory: /Mem:\s*(\d+)/i,
      players: /Player:\s*(\d+)/i,
      ai: /AI:\s*(\d+)/i
    };

    this.tail = null;
    this.serverLogPath = options.serverLogPath || '/home/steam/arma-reforger/server.log';
  }

  async mount() {
    this.logger.info('ServerStatsMonitor plugin mounted');
    this.logger.info(`Monitoring: ${this.serverLogPath}`);

    // Check if file exists
    if (!fs.existsSync(this.serverLogPath)) {
      this.logger.error(`Server log file not found: ${this.serverLogPath}`);
      return;
    }

    try {
      // Start tailing the server log
      this.tail = new Tail(this.serverLogPath, {
        fromBeginning: false,
        follow: true,
        useWatchFile: true
      });

      this.tail.on('line', (line) => this.parseLine(line));

      this.tail.on('error', (error) => {
        this.logger.error('ServerStatsMonitor tail error:', error.message);
      });

      this.logger.info('ServerStatsMonitor: Started tailing server.log');

    } catch (error) {
      this.logger.error('Failed to start ServerStatsMonitor:', error.message);
    }
  }

  parseLine(line) {
    try {
      let updated = false;

      // Parse FPS
      const fpsMatch = line.match(this.patterns.fps);
      if (fpsMatch) {
        this.latestStats.fps = parseFloat(fpsMatch[1]);
        updated = true;
      }

      // Parse Memory (in kB)
      const memoryMatch = line.match(this.patterns.memory);
      if (memoryMatch) {
        this.latestStats.memory = parseInt(memoryMatch[1]);
        updated = true;
      }

      // Parse Players
      const playersMatch = line.match(this.patterns.players);
      if (playersMatch) {
        this.latestStats.players = parseInt(playersMatch[1]);
        updated = true;
      }

      // Parse AI count
      const aiMatch = line.match(this.patterns.ai);
      if (aiMatch) {
        this.latestStats.ai = parseInt(aiMatch[1]);
        updated = true;
      }

      if (updated) {
        this.latestStats.lastUpdate = new Date();
        this.logger.verbose(`ServerStats: FPS=${this.latestStats.fps}, Memory=${this.latestStats.memory}kB, Players=${this.latestStats.players}, AI=${this.latestStats.ai}`);

        // Emit event for other plugins
        this.app.emit('serverStats', this.latestStats);
      }

    } catch (error) {
      this.logger.error('Error parsing server stats line:', error.message);
    }
  }

  getLatestStats() {
    return { ...this.latestStats };
  }

  async unmount() {
    if (this.tail) {
      this.tail.unwatch();
      this.logger.info('ServerStatsMonitor: Stopped tailing server.log');
    }
    this.logger.info('ServerStatsMonitor plugin unmounted');
  }
}

module.exports = ServerStatsMonitor;
