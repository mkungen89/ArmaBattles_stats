/**
 * LogParser Plugin
 * Parses Arma Reforger console.log for game events
 */

class LogParser {
  constructor(app, options) {
    this.app = app;
    this.options = options;
    this.logger = app.logger;
    
    // Regular expressions for parsing different events - Arma Reforger format
    this.patterns = {
      // Kill event: various formats
      kill: /killed.*by.*with/i,

      // Player connection - BattlEye format: 'Player #0 ExiliM (IP:port) connected'
      connect: /Player\s*#\d+\s+(.+?)\s+\([^)]+\)\s+connected/i,
      // Alternative: NETWORK log format
      connectAlt: /Creating player:.*Name=(.+)/i,

      // Player disconnection
      disconnect: /Player\s*#\d+\s+(.+?)\s+disconnected/i,
      disconnectAlt: /Player.*disconnected/i,

      // Base capture (Campaign mode)
      baseCapture: /captured|seized|taken.*base/i,

      // Server stats - Arma Reforger format
      fps: /FPS:\s*(\d+\.?\d*)/i,
      memory: /Mem:\s*(\d+)/i,
      players: /Player:\s*(\d+)/i
    };
  }

  async mount() {
    this.logger.info('LogParser plugin mounted');
    
    // Listen to log lines
    this.app.on('logLine', (line) => this.parseLine(line));
  }

  parseLine(line) {
    try {
      // Debug: log all lines containing interesting keywords
      if (line.includes('connected') || line.includes('Creating player') || line.includes('killed')) {
        this.logger.verbose(`LOG LINE: ${line.substring(0, 150)}`);
      }

      // Parse kills
      if (this.options.parseKills && this.patterns.kill.test(line)) {
        const killData = this.parseKill(line);
        if (killData) {
          this.app.emit('kill', killData);
        }
      }

      // Parse connections
      if (this.options.parseConnections) {
        // Try main pattern first, then alternative
        let connectMatch = line.match(this.patterns.connect);
        if (!connectMatch) {
          connectMatch = line.match(this.patterns.connectAlt);
        }

        if (connectMatch) {
          const playerName = connectMatch[1].trim();
          this.logger.info(`Player connected: ${playerName}`);
          this.app.emit('playerConnect', {
            playerName: playerName,
            timestamp: Date.now(),
            rawLine: line
          });
        }

        // Check for disconnect
        let disconnectMatch = line.match(this.patterns.disconnect);
        if (disconnectMatch) {
          const playerName = disconnectMatch[1].trim();
          this.logger.info(`Player disconnected: ${playerName}`);
          this.app.emit('playerDisconnect', {
            playerName: playerName,
            timestamp: Date.now(),
            rawLine: line
          });
        }
      }

      // Parse base captures
      if (this.options.parseBasesCaptures && this.patterns.baseCapture.test(line)) {
        const captureData = this.parseBaseCapture(line);
        if (captureData) {
          this.app.emit('baseCapture', captureData);
        }
      }

      // Parse server stats
      const fpsMatch = line.match(this.patterns.fps);
      if (fpsMatch) {
        this.app.emit('serverFPS', parseFloat(fpsMatch[1]));
      }

      const memoryMatch = line.match(this.patterns.memory);
      if (memoryMatch) {
        this.app.emit('serverMemory', parseFloat(memoryMatch[1]));
      }

      const playersMatch = line.match(this.patterns.players);
      if (playersMatch) {
        this.app.emit('serverPlayers', {
          current: parseInt(playersMatch[1]),
          max: parseInt(playersMatch[2])
        });
      }
      
    } catch (error) {
      this.logger.error('Error parsing log line:', error.message);
    }
  }

  parseKill(line) {
    // Example log format variations to handle:
    // "Player John (ID:123) killed Player Jane (ID:456) with M16A2"
    // Try to extract killer, victim, and weapon
    
    try {
      // This is a basic parser - you'll need to adjust based on actual log format
      const match = line.match(/(\w+).*killed.*(\w+).*with\s+(.+)/i);
      
      if (match) {
        return {
          killer: match[1].trim(),
          victim: match[2].trim(),
          weapon: match[3].trim(),
          timestamp: Date.now(),
          rawLine: line
        };
      }
    } catch (error) {
      this.logger.verbose('Failed to parse kill event:', line);
    }
    
    return null;
  }

  parseConnection(line) {
    try {
      // Extract player name and ID from connection message
      const match = line.match(/Player\s+(.+?)\s+.*connected|joined/i);
      
      if (match) {
        return {
          playerName: match[1].trim(),
          timestamp: Date.now(),
          rawLine: line
        };
      }
    } catch (error) {
      this.logger.verbose('Failed to parse connection:', line);
    }
    
    return null;
  }

  parseDisconnection(line) {
    try {
      const match = line.match(/Player\s+(.+?)\s+.*disconnected|left/i);
      
      if (match) {
        return {
          playerName: match[1].trim(),
          timestamp: Date.now(),
          rawLine: line
        };
      }
    } catch (error) {
      this.logger.verbose('Failed to parse disconnection:', line);
    }
    
    return null;
  }

  parseBaseCapture(line) {
    try {
      // Extract faction and base name
      const match = line.match(/(.+?)\s+captured\s+(.+)/i);
      
      if (match) {
        return {
          faction: match[1].trim(),
          baseName: match[2].trim(),
          timestamp: Date.now(),
          rawLine: line
        };
      }
    } catch (error) {
      this.logger.verbose('Failed to parse base capture:', line);
    }
    
    return null;
  }

  async unmount() {
    this.logger.info('LogParser plugin unmounted');
  }
}

module.exports = LogParser;
