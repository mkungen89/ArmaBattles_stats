/**
 * ArmaBattles Stats Collector
 * Modified from ReforgerJS by ZSU-GG-Reforger
 * License: BSL-1.0 (Boost Software License)
 * 
 * This application collects Arma Reforger server statistics and syncs them
 * to the ArmaBattles Laravel backend API and/or MySQL database.
 */

const fs = require('fs');
const path = require('path');
const EventEmitter = require('events');
require('dotenv').config();

// Load configuration
const config = require('./config.json');

// Core modules
const Logger = require('./core/logger');
const Database = require('./core/database');
const APIClient = require('./core/api-client');
const LogReader = require('./core/log-reader');
const ServerQuery = require('./core/server-query');

// Initialize logger
const logger = new Logger(config.consoleLogLevel, config.outputLogLevel);

class ArmaBattlesStats extends EventEmitter {
  constructor() {
    super();
    
    this.config = config;
    this.logger = logger;
    this.database = null;
    this.apiClient = null;
    this.logReader = null;
    this.serverQuery = null;
    this.plugins = new Map();
    
    logger.info('Initializing ArmaBattles Stats Collector...');
  }

  async init() {
    try {
      // Initialize database connection
      if (this.config.database.enabled) {
        this.database = new Database(this.config.database, this.logger);
        await this.database.connect();
        logger.info('Database connected successfully');
      }

      // Initialize API client
      if (this.config.api.enabled) {
        this.apiClient = new APIClient(this.config.api, this.logger);
        logger.info('API client initialized');
      }

      // Initialize log reader
      this.logReader = new LogReader(
        this.config.server.logDir,
        this.config.server.logReaderMode,
        this.logger
      );

      // Initialize server query
      this.serverQuery = new ServerQuery(
        this.config.server.host,
        this.config.server.queryPort,
        this.logger
      );

      // Load plugins
      await this.loadPlugins();

      // Start log reader
      this.logReader.on('line', (line) => this.handleLogLine(line));
      this.logReader.start();

      logger.info('ArmaBattles Stats Collector started successfully!');
      logger.info(`Monitoring server: ${this.config.server.name}`);
      logger.info(`Log directory: ${this.config.server.logDir}`);
      
    } catch (error) {
      logger.error('Failed to initialize:', error);
      process.exit(1);
    }
  }

  async loadPlugins() {
    const pluginsDir = path.join(__dirname, 'plugins');
    
    for (const pluginConfig of this.config.plugins) {
      if (pluginConfig.disabled) {
        logger.verbose(`Plugin ${pluginConfig.plugin} is disabled`);
        continue;
      }

      try {
        const pluginPath = path.join(pluginsDir, `${pluginConfig.plugin}.js`);
        
        if (!fs.existsSync(pluginPath)) {
          logger.warn(`Plugin file not found: ${pluginPath}`);
          continue;
        }

        const PluginClass = require(pluginPath);
        const plugin = new PluginClass(this, pluginConfig.options || {});
        
        this.plugins.set(pluginConfig.plugin, plugin);
        
        if (plugin.mount) {
          await plugin.mount();
        }
        
        logger.info(`Plugin loaded: ${pluginConfig.plugin}`);
      } catch (error) {
        logger.error(`Failed to load plugin ${pluginConfig.plugin}:`, error);
      }
    }
  }

  handleLogLine(line) {
    // Emit log line event for plugins to process
    this.emit('logLine', line);
  }

  async shutdown() {
    logger.info('Shutting down ArmaBattles Stats Collector...');
    
    // Unmount all plugins
    for (const [name, plugin] of this.plugins) {
      if (plugin.unmount) {
        try {
          await plugin.unmount();
          logger.verbose(`Plugin unmounted: ${name}`);
        } catch (error) {
          logger.error(`Error unmounting plugin ${name}:`, error);
        }
      }
    }

    // Close database connection
    if (this.database) {
      await this.database.disconnect();
    }

    // Stop log reader
    if (this.logReader) {
      this.logReader.stop();
    }

    logger.info('Shutdown complete');
    process.exit(0);
  }
}

// Create and start the application
const app = new ArmaBattlesStats();

// Handle shutdown signals
process.on('SIGINT', () => app.shutdown());
process.on('SIGTERM', () => app.shutdown());

// Handle unhandled rejections
process.on('unhandledRejection', (error) => {
  logger.error('Unhandled rejection:', error);
});

// Start the application
app.init().catch((error) => {
  logger.error('Fatal error during initialization:', error);
  process.exit(1);
});

module.exports = ArmaBattlesStats;
