/**
 * Log Reader Module
 * Reads and tails Arma Reforger server logs in real-time
 */

const fs = require('fs');
const path = require('path');
const { Tail } = require('tail');
const EventEmitter = require('events');

class LogReader extends EventEmitter {
  constructor(logDir, mode = 'tail', logger) {
    super();
    
    this.logDir = logDir;
    this.mode = mode;
    this.logger = logger;
    this.tail = null;
    this.currentLogFile = null;
  }

  start() {
    try {
      // Find the most recent log directory
      const logFile = this.findLatestLogFile();
      
      if (!logFile) {
        this.logger.error('No log file found in:', this.logDir);
        throw new Error('No log file found');
      }

      this.currentLogFile = logFile;
      this.logger.info('Monitoring log file:', logFile);

      if (this.mode === 'tail') {
        this.startTail(logFile);
      } else {
        this.logger.error('Unsupported log reader mode:', this.mode);
      }
      
    } catch (error) {
      this.logger.error('Failed to start log reader:', error.message);
      throw error;
    }
  }

  findLatestLogFile() {
    try {
      // Check if logDir exists
      if (!fs.existsSync(this.logDir)) {
        this.logger.error('Log directory does not exist:', this.logDir);
        return null;
      }

      // Read all subdirectories (log sessions)
      const entries = fs.readdirSync(this.logDir, { withFileTypes: true });
      const logDirs = entries
        .filter(entry => entry.isDirectory() && entry.name.startsWith('logs_'))
        .map(dir => ({
          name: dir.name,
          path: path.join(this.logDir, dir.name),
          time: fs.statSync(path.join(this.logDir, dir.name)).mtime
        }))
        .sort((a, b) => b.time - a.time);

      if (logDirs.length === 0) {
        this.logger.warn('No log directories found in:', this.logDir);
        return null;
      }

      // Get the most recent log directory
      const latestLogDir = logDirs[0];
      this.logger.verbose('Latest log directory:', latestLogDir.name);

      // Find console.log in that directory
      const consoleLogPath = path.join(latestLogDir.path, 'console.log');
      
      if (fs.existsSync(consoleLogPath)) {
        return consoleLogPath;
      }

      this.logger.warn('console.log not found in:', latestLogDir.path);
      return null;
      
    } catch (error) {
      this.logger.error('Error finding log file:', error.message);
      return null;
    }
  }

  startTail(logFile) {
    this.tail = new Tail(logFile, {
      fromBeginning: false,
      follow: true,
      useWatchFile: true,
      fsWatchOptions: {
        interval: 100
      }
    });

    this.tail.on('line', (line) => {
      this.emit('line', line);
    });

    this.tail.on('error', (error) => {
      this.logger.error('Tail error:', error.message);
    });

    this.logger.verbose('Tail started on:', logFile);
  }

  stop() {
    if (this.tail) {
      this.tail.unwatch();
      this.logger.verbose('Log reader stopped');
    }
  }

  // Method to manually watch for new log directories
  watchForNewLogs() {
    setInterval(() => {
      const newLogFile = this.findLatestLogFile();
      
      if (newLogFile && newLogFile !== this.currentLogFile) {
        this.logger.info('New log file detected:', newLogFile);
        this.stop();
        this.currentLogFile = newLogFile;
        this.startTail(newLogFile);
      }
    }, 30000); // Check every 30 seconds
  }
}

module.exports = LogReader;
