/**
 * Logger Module
 * Handles logging at different levels
 */

const fs = require('fs');
const path = require('path');

const LOG_LEVELS = {
  verbose: 0,
  info: 1,
  warn: 2,
  error: 3
};

class Logger {
  constructor(consoleLevel = 'info', fileLevel = 'info') {
    this.consoleLevel = consoleLevel in LOG_LEVELS ? LOG_LEVELS[consoleLevel] : LOG_LEVELS.info;
    this.fileLevel = fileLevel in LOG_LEVELS ? LOG_LEVELS[fileLevel] : LOG_LEVELS.info;
    
    // Create logs directory
    this.logsDir = path.join(__dirname, '../logs');
    if (!fs.existsSync(this.logsDir)) {
      fs.mkdirSync(this.logsDir, { recursive: true });
    }
    
    // Create log file with timestamp
    const timestamp = new Date().toISOString().replace(/:/g, '-').split('.')[0];
    this.logFile = path.join(this.logsDir, `armabattles-${timestamp}.log`);
  }

  log(level, ...args) {
    const timestamp = new Date().toISOString();
    const levelNum = LOG_LEVELS[level];
    const prefix = `[${timestamp}] [${level.toUpperCase()}]`;
    const message = args.map(arg => 
      typeof arg === 'object' ? JSON.stringify(arg, null, 2) : arg
    ).join(' ');

    // Console output
    if (levelNum >= this.consoleLevel) {
      const coloredPrefix = this.colorize(prefix, level);
      console.log(coloredPrefix, message);
    }

    // File output
    if (levelNum >= this.fileLevel) {
      const logLine = `${prefix} ${message}\n`;
      fs.appendFileSync(this.logFile, logLine);
    }
  }

  colorize(text, level) {
    const colors = {
      verbose: '\x1b[90m', // Gray
      info: '\x1b[36m',    // Cyan
      warn: '\x1b[33m',    // Yellow
      error: '\x1b[31m'    // Red
    };
    const reset = '\x1b[0m';
    return `${colors[level] || ''}${text}${reset}`;
  }

  verbose(...args) {
    this.log('verbose', ...args);
  }

  info(...args) {
    this.log('info', ...args);
  }

  warn(...args) {
    this.log('warn', ...args);
  }

  error(...args) {
    this.log('error', ...args);
  }
}

module.exports = Logger;
