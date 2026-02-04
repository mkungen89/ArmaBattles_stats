/**
 * LogParser Plugin
 * Parses Arma Reforger console.log for game events
 */

class LogParser {
  constructor(app, options) {
    this.app = app;
    this.options = options;
    this.logger = app.logger;
    
    // Regular expressions for parsing different events
    this.patterns = {
      // Kill event: Player X killed Player Y with Weapon Z
      kill: /killed.*by.*with/i,
      
      // Player connection
      connect: /Player.*connected|joined/i,
      disconnect: /Player.*disconnected|left/i,
      
      // Base capture (Campaign mode)
      baseCapture: /captured|seized|taken.*base/i,
      
      // Server stats
      fps: /FPS:\s*(\d+\.?\d*)/i,
      memory: /Memory:\s*(\d+\.?\d*)\s*MB/i,
      players: /Players:\s*(\d+)\/(\d+)/i
    };
  }

  async mount() {
    this.logger.info('LogParser plugin mounted');
    
    // Listen to log lines
    this.app.on('logLine', (line) => this.parseLine(line));
  }

  parseLine(line) {
    try {
      // Parse kills
      if (this.options.parseKills && this.patterns.kill.test(line)) {
        const killData = this.parseKill(line);
        if (killData) {
          this.app.emit('kill', killData);
        }
      }

      // Parse connections
      if (this.options.parseConnections) {
        if (this.patterns.connect.test(line)) {
          const connectData = this.parseConnection(line);
          if (connectData) {
            this.app.emit('playerConnect', connectData);
          }
        }
        
        if (this.patterns.disconnect.test(line)) {
          const disconnectData = this.parseDisconnection(line);
          if (disconnectData) {
            this.app.emit('playerDisconnect', disconnectData);
          }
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
