/**
 * ServerManager Plugin
 * Exposes a management API on port 3002 for the Laravel admin panel.
 * Handles: health/status, config management, mod management, service control,
 * server updates, log viewing, anticheat stats, and player management (proxy to RconManager).
 *
 * Security: API key (Bearer token) + IP whitelist
 */

const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { execFile, exec } = require('child_process');

class ServerManager {
  constructor(app, options) {
    this.app = app;
    this.options = options;
    this.logger = app.logger;
    this.server = null;

    this.port = options.port || 3002;
    this.apiKey = options.apiKey || '';
    this.allowedIPs = options.allowedIPs || [];

    // Paths
    this.armaConfigPath = options.armaConfigPath || '/home/steam/.config/ArmaReforgerServer/config.json';
    this.statsConfigPath = options.statsConfigPath || '/home/steam/armabattles-stats/config.json';
    this.armaServerDir = options.armaServerDir || '/home/steam/arma-reforger';
    this.armaLogDir = options.armaLogDir || '/home/steam/.config/ArmaReforgerServer/logs';
    this.statsLogDir = options.statsLogDir || '/home/steam/armabattles-stats/logs';
    this.serverLogPath = options.serverLogPath || '/home/steam/arma-reforger/server.log';
    this.addonsDir = options.addonsDir || '/home/steam/.config/ArmaReforgerServer/addons';
    this.installScript = options.installScript || '/home/steam/arma-reforger/install_server.sh';

    // Service names
    this.armaServiceName = options.armaServiceName || 'arma-reforger';
    this.statsServiceName = options.statsServiceName || 'armabattles-stats';

    this.maxLogLines = options.maxLogLines || 500;

    // Update tracking
    this.updateInProgress = false;
    this.updateStatus = null;

    // Latest Raven AC stats (populated via event listener)
    this.latestRavenStats = null;
  }

  async mount() {
    if (!this.apiKey) {
      this.logger.warn('ServerManager: No API key configured! Plugin will reject all requests.');
    }

    // Listen for Raven AC stats
    this.app.on('ravenStats', (data) => {
      this.latestRavenStats = data;
    });

    this.server = http.createServer((req, res) => this.handleRequest(req, res));

    this.server.listen(this.port, '0.0.0.0', () => {
      this.logger.info(`ServerManager: HTTP server listening on port ${this.port}`);
    });

    this.server.on('error', (err) => {
      this.logger.error('ServerManager: Server error:', err.message);
    });
  }

  // =========================================================================
  // Request handling
  // =========================================================================

  async handleRequest(req, res) {
    // CORS headers
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

    if (req.method === 'OPTIONS') {
      res.writeHead(204);
      res.end();
      return;
    }

    // IP whitelist check
    const clientIP = this.getClientIP(req);
    if (this.allowedIPs.length > 0 && !this.allowedIPs.includes(clientIP)) {
      this.logger.warn(`ServerManager: Blocked request from ${clientIP}`);
      this.sendJSON(res, 403, { error: 'Forbidden' });
      return;
    }

    // Auth check
    const authHeader = req.headers.authorization;
    if (!authHeader || !this.validateAuth(authHeader)) {
      this.sendJSON(res, 401, { error: 'Unauthorized' });
      return;
    }

    // Parse URL
    const url = new URL(req.url, `http://${req.headers.host}`);
    const pathname = url.pathname;

    try {
      await this.route(req, res, pathname, url);
    } catch (error) {
      this.logger.error(`ServerManager: Request error [${req.method} ${pathname}]:`, error.message);
      this.sendJSON(res, 500, { error: error.message });
    }
  }

  getClientIP(req) {
    const forwarded = req.headers['x-forwarded-for'];
    if (forwarded) {
      return forwarded.split(',')[0].trim();
    }
    return req.socket.remoteAddress.replace(/^::ffff:/, '');
  }

  validateAuth(authHeader) {
    if (!authHeader.startsWith('Bearer ')) return false;
    const token = authHeader.substring(7);
    return token === this.apiKey;
  }

  // =========================================================================
  // Router
  // =========================================================================

  async route(req, res, pathname, url) {
    const method = req.method;

    // Health & Status
    if (method === 'GET' && pathname === '/manage/health') return this.handleHealth(res);
    if (method === 'GET' && pathname === '/manage/status') return this.handleStatus(res);

    // Config
    if (method === 'GET' && pathname === '/manage/config/arma') return this.handleGetArmaConfig(res);
    if (method === 'PUT' && pathname === '/manage/config/arma') return this.handlePutArmaConfig(req, res);
    if (method === 'GET' && pathname === '/manage/config/stats') return this.handleGetStatsConfig(res);
    if (method === 'PUT' && pathname === '/manage/config/stats') return this.handlePutStatsConfig(req, res);

    // Mods
    if (method === 'GET' && pathname === '/manage/mods') return this.handleGetMods(res);
    if (method === 'POST' && pathname === '/manage/mods') return this.handleAddMod(req, res);

    // Mod delete: /manage/mods/:modId
    const modDeleteMatch = pathname.match(/^\/manage\/mods\/([^/]+)$/);
    if (method === 'DELETE' && modDeleteMatch) return this.handleDeleteMod(modDeleteMatch[1], res);

    // Services
    if (method === 'POST' && pathname === '/manage/services/arma/restart') return this.handleServiceAction('arma', 'restart', res);
    if (method === 'POST' && pathname === '/manage/services/arma/stop') return this.handleServiceAction('arma', 'stop', res);
    if (method === 'POST' && pathname === '/manage/services/arma/start') return this.handleServiceAction('arma', 'start', res);
    if (method === 'POST' && pathname === '/manage/services/stats/restart') return this.handleStatsRestart(res);

    // Server update
    if (method === 'POST' && pathname === '/manage/server/update') return this.handleServerUpdate(res);
    if (method === 'GET' && pathname === '/manage/server/update/status') return this.handleUpdateStatus(res);

    // Logs
    if (method === 'GET' && pathname === '/manage/logs/arma') return this.handleLogs('arma', url, res);
    if (method === 'GET' && pathname === '/manage/logs/arma-stdout') return this.handleLogs('arma-stdout', url, res);
    if (method === 'GET' && pathname === '/manage/logs/stats') return this.handleLogs('stats', url, res);
    if (method === 'GET' && pathname === '/manage/logs/stats-service') return this.handleLogs('stats-service', url, res);

    // Anticheat
    if (method === 'GET' && pathname === '/manage/anticheat') return this.handleAnticheat(res);

    // Player management (proxy to RconManager)
    if (method === 'GET' && pathname === '/manage/players') return this.handleGetPlayers(res);
    if (method === 'POST' && pathname === '/manage/players/kick') return this.handleKickPlayer(req, res);
    if (method === 'POST' && pathname === '/manage/players/ban') return this.handleBanPlayer(req, res);
    if (method === 'POST' && pathname === '/manage/players/unban') return this.handleUnbanPlayer(req, res);
    if (method === 'GET' && pathname === '/manage/players/bans') return this.handleGetBans(res);
    if (method === 'POST' && pathname === '/manage/players/broadcast') return this.handleBroadcast(req, res);

    this.sendJSON(res, 404, { error: 'Not found' });
  }

  // =========================================================================
  // Health & Status
  // =========================================================================

  async handleHealth(res) {
    const armaActive = await this.isServiceActive(this.armaServiceName);
    const statsActive = await this.isServiceActive(this.statsServiceName);
    const rconConnected = this.app.rconClient ? this.app.rconClient.isReady() : false;

    this.sendJSON(res, 200, {
      status: 'ok',
      timestamp: new Date().toISOString(),
      services: {
        arma: armaActive ? 'running' : 'stopped',
        stats: statsActive ? 'running' : 'stopped'
      },
      rcon: rconConnected ? 'connected' : 'disconnected',
      api: 'online'
    });
  }

  async handleStatus(res) {
    const [armaStatus, statsStatus, armaActive, statsActive] = await Promise.all([
      this.getServiceStatus(this.armaServiceName),
      this.getServiceStatus(this.statsServiceName),
      this.isServiceActive(this.armaServiceName),
      this.isServiceActive(this.statsServiceName)
    ]);

    // System info
    const cpus = os.cpus();
    const loadAvg = os.loadavg();
    const totalMem = os.totalmem();
    const freeMem = os.freemem();
    const uptime = os.uptime();

    // Disk usage
    const diskUsage = await this.getDiskUsage();

    // Player count from RconManager
    const rconManager = this.app.plugins.get('RconManager');
    const playerCount = rconManager ? rconManager.onlinePlayers.size : 0;
    const players = rconManager ? Array.from(rconManager.onlinePlayers.values()) : [];

    // RCON status
    const rconConnected = this.app.rconClient ? this.app.rconClient.isReady() : false;

    this.sendJSON(res, 200, {
      timestamp: new Date().toISOString(),
      services: {
        arma: {
          active: armaActive,
          status: armaStatus
        },
        stats: {
          active: statsActive,
          status: statsStatus
        }
      },
      rcon: {
        connected: rconConnected
      },
      server: {
        name: this.app.config.server.name,
        host: this.app.config.server.host,
        queryPort: this.app.config.server.queryPort,
        rconPort: this.app.config.server.rconPort
      },
      players: {
        count: playerCount,
        list: players
      },
      system: {
        hostname: os.hostname(),
        platform: os.platform(),
        arch: os.arch(),
        cpuCount: cpus.length,
        cpuModel: cpus.length > 0 ? cpus[0].model : 'unknown',
        loadAvg: {
          '1m': loadAvg[0],
          '5m': loadAvg[1],
          '15m': loadAvg[2]
        },
        memory: {
          total: totalMem,
          free: freeMem,
          used: totalMem - freeMem,
          usagePercent: Math.round(((totalMem - freeMem) / totalMem) * 100)
        },
        uptime,
        disk: diskUsage
      },
      updateInProgress: this.updateInProgress
    });
  }

  // =========================================================================
  // Config management
  // =========================================================================

  async handleGetArmaConfig(res) {
    try {
      const raw = fs.readFileSync(this.armaConfigPath, 'utf8');
      const config = JSON.parse(raw);
      // Redact sensitive fields
      const redacted = this.redactConfig(config, ['rcon.password', 'game.passwordAdmin']);
      this.sendJSON(res, 200, { success: true, config: redacted });
    } catch (error) {
      this.sendJSON(res, 500, { error: `Failed to read Arma config: ${error.message}` });
    }
  }

  async handlePutArmaConfig(req, res) {
    const body = await this.parseBody(req);

    if (!body.config) {
      this.sendJSON(res, 400, { error: 'Missing "config" field in request body' });
      return;
    }

    // Validate required fields
    const validation = this.validateArmaConfig(body.config);
    if (!validation.valid) {
      this.sendJSON(res, 400, { error: `Config validation failed: ${validation.errors.join(', ')}` });
      return;
    }

    // Merge redacted fields back from existing config
    try {
      const existingRaw = fs.readFileSync(this.armaConfigPath, 'utf8');
      const existingConfig = JSON.parse(existingRaw);
      const merged = this.mergeRedactedFields(body.config, existingConfig);

      // Atomic write: write to .tmp, backup to .bak, rename to original
      await this.atomicWriteJSON(this.armaConfigPath, merged);

      this.logger.info('ServerManager: Arma config updated successfully');
      this.sendJSON(res, 200, { success: true, message: 'Arma config updated. Restart the server to apply changes.' });
    } catch (error) {
      this.sendJSON(res, 500, { error: `Failed to update Arma config: ${error.message}` });
    }
  }

  async handleGetStatsConfig(res) {
    try {
      const raw = fs.readFileSync(this.statsConfigPath, 'utf8');
      const config = JSON.parse(raw);
      const redacted = this.redactConfig(config, [
        'server.rconPassword',
        'api.apiKey',
        'database.password'
      ]);
      this.sendJSON(res, 200, { success: true, config: redacted });
    } catch (error) {
      this.sendJSON(res, 500, { error: `Failed to read stats config: ${error.message}` });
    }
  }

  async handlePutStatsConfig(req, res) {
    const body = await this.parseBody(req);

    if (!body.config) {
      this.sendJSON(res, 400, { error: 'Missing "config" field in request body' });
      return;
    }

    try {
      const existingRaw = fs.readFileSync(this.statsConfigPath, 'utf8');
      const existingConfig = JSON.parse(existingRaw);
      const merged = this.mergeRedactedFields(body.config, existingConfig);

      await this.atomicWriteJSON(this.statsConfigPath, merged);

      this.logger.info('ServerManager: Stats config updated successfully');
      this.sendJSON(res, 200, { success: true, message: 'Stats config updated. Restart stats collector to apply changes.' });
    } catch (error) {
      this.sendJSON(res, 500, { error: `Failed to update stats config: ${error.message}` });
    }
  }

  // =========================================================================
  // Mod management
  // =========================================================================

  async handleGetMods(res) {
    try {
      const raw = fs.readFileSync(this.armaConfigPath, 'utf8');
      const config = JSON.parse(raw);
      const configMods = (config.game && config.game.mods) || [];

      // Also list addon directories
      let addonDirs = [];
      try {
        addonDirs = fs.readdirSync(this.addonsDir).filter(entry => {
          const fullPath = path.join(this.addonsDir, entry);
          return fs.statSync(fullPath).isDirectory();
        });
      } catch (e) {
        // addons dir may not exist
      }

      this.sendJSON(res, 200, {
        success: true,
        mods: configMods,
        addonDirectories: addonDirs
      });
    } catch (error) {
      this.sendJSON(res, 500, { error: `Failed to list mods: ${error.message}` });
    }
  }

  async handleAddMod(req, res) {
    const body = await this.parseBody(req);

    if (!body.modId || !body.name) {
      this.sendJSON(res, 400, { error: 'Missing required fields: modId, name' });
      return;
    }

    try {
      const raw = fs.readFileSync(this.armaConfigPath, 'utf8');
      const config = JSON.parse(raw);

      if (!config.game) config.game = {};
      if (!config.game.mods) config.game.mods = [];

      // Check for duplicate
      const existing = config.game.mods.find(m => m.modId === body.modId);
      if (existing) {
        this.sendJSON(res, 409, { error: `Mod ${body.modId} already exists in config` });
        return;
      }

      const newMod = { modId: body.modId, name: body.name };
      if (body.version) newMod.version = body.version;

      config.game.mods.push(newMod);

      await this.atomicWriteJSON(this.armaConfigPath, config);

      this.logger.info(`ServerManager: Added mod ${body.modId} (${body.name})`);
      this.sendJSON(res, 201, { success: true, message: 'Mod added to config. Restart the server to apply.', mod: newMod });
    } catch (error) {
      this.sendJSON(res, 500, { error: `Failed to add mod: ${error.message}` });
    }
  }

  async handleDeleteMod(modId, res) {
    try {
      const raw = fs.readFileSync(this.armaConfigPath, 'utf8');
      const config = JSON.parse(raw);

      if (!config.game || !config.game.mods) {
        this.sendJSON(res, 404, { error: 'No mods found in config' });
        return;
      }

      const index = config.game.mods.findIndex(m => m.modId === modId);
      if (index === -1) {
        this.sendJSON(res, 404, { error: `Mod ${modId} not found in config` });
        return;
      }

      const removed = config.game.mods.splice(index, 1)[0];

      await this.atomicWriteJSON(this.armaConfigPath, config);

      this.logger.info(`ServerManager: Removed mod ${modId} (${removed.name})`);
      this.sendJSON(res, 200, { success: true, message: 'Mod removed from config. Restart the server to apply.', removed });
    } catch (error) {
      this.sendJSON(res, 500, { error: `Failed to remove mod: ${error.message}` });
    }
  }

  // =========================================================================
  // Service control
  // =========================================================================

  async handleServiceAction(service, action, res) {
    const serviceName = service === 'arma' ? this.armaServiceName : this.statsServiceName;
    const allowedActions = ['start', 'stop', 'restart'];

    if (!allowedActions.includes(action)) {
      this.sendJSON(res, 400, { error: `Invalid action: ${action}` });
      return;
    }

    try {
      const result = await this.execCommand('sudo', ['/usr/bin/systemctl', action, serviceName]);
      this.logger.info(`ServerManager: ${action} ${serviceName} - success`);
      this.sendJSON(res, 200, {
        success: true,
        message: `Service ${serviceName} ${action} executed`,
        output: result.stdout
      });
    } catch (error) {
      this.logger.error(`ServerManager: ${action} ${serviceName} failed:`, error.message);
      this.sendJSON(res, 500, { error: `Failed to ${action} ${serviceName}: ${error.message}` });
    }
  }

  async handleStatsRestart(res) {
    // Send response first, then restart ourselves
    this.sendJSON(res, 200, {
      success: true,
      message: 'Stats collector restart initiated. Service will be back in ~12 seconds.'
    });

    this.logger.info('ServerManager: Self-restart initiated via API');

    // Wait 2 seconds for the response to be sent, then restart
    setTimeout(() => {
      const serviceName = this.statsServiceName;
      exec(`sudo /usr/bin/systemctl restart ${serviceName}`, (err) => {
        if (err) {
          this.logger.error('ServerManager: Self-restart failed:', err.message);
        }
        // If successful, this process will be killed by systemd
      });
    }, 2000);
  }

  // =========================================================================
  // Server update (steamcmd)
  // =========================================================================

  async handleServerUpdate(res) {
    if (this.updateInProgress) {
      this.sendJSON(res, 409, { error: 'Update already in progress', status: this.updateStatus });
      return;
    }

    this.updateInProgress = true;
    this.updateStatus = { phase: 'starting', startedAt: new Date().toISOString(), output: '' };

    this.sendJSON(res, 202, {
      success: true,
      message: 'Server update started. Poll /manage/server/update/status for progress.'
    });

    // Run update asynchronously
    this.runServerUpdate();
  }

  async runServerUpdate() {
    try {
      // Phase 1: Stop Arma
      this.updateStatus.phase = 'stopping_server';
      this.logger.info('ServerManager: Update - stopping Arma server');
      await this.execCommand('sudo', ['/usr/bin/systemctl', 'stop', this.armaServiceName]);

      // Phase 2: Run install script (steamcmd)
      this.updateStatus.phase = 'updating';
      this.logger.info('ServerManager: Update - running install script');
      const result = await this.execCommand(this.installScript, [], { timeout: 600000 }); // 10 min timeout
      this.updateStatus.output = result.stdout + (result.stderr || '');

      // Phase 3: Start Arma
      this.updateStatus.phase = 'starting_server';
      this.logger.info('ServerManager: Update - starting Arma server');
      await this.execCommand('sudo', ['/usr/bin/systemctl', 'start', this.armaServiceName]);

      this.updateStatus.phase = 'completed';
      this.updateStatus.completedAt = new Date().toISOString();
      this.logger.info('ServerManager: Server update completed successfully');
    } catch (error) {
      this.updateStatus.phase = 'failed';
      this.updateStatus.error = error.message;
      this.logger.error('ServerManager: Server update failed:', error.message);

      // Try to start the server even if update failed
      try {
        await this.execCommand('sudo', ['/usr/bin/systemctl', 'start', this.armaServiceName]);
      } catch (startErr) {
        this.logger.error('ServerManager: Failed to start server after update failure:', startErr.message);
      }
    } finally {
      this.updateInProgress = false;
    }
  }

  handleUpdateStatus(res) {
    this.sendJSON(res, 200, {
      updateInProgress: this.updateInProgress,
      status: this.updateStatus
    });
  }

  // =========================================================================
  // Log viewing
  // =========================================================================

  async handleLogs(logType, url, res) {
    const requestedLines = parseInt(url.searchParams.get('lines')) || 100;
    const lines = Math.min(requestedLines, this.maxLogLines);

    let logPath;

    switch (logType) {
      case 'arma': {
        // Find the latest console.log in the latest log directory
        logPath = this.findLatestArmaLog();
        break;
      }
      case 'arma-stdout':
        logPath = this.serverLogPath;
        break;
      case 'stats': {
        logPath = this.findLatestStatsLog();
        break;
      }
      case 'stats-service':
        // journalctl for stats service
        return this.handleJournalLog(this.statsServiceName, lines, res);
      default:
        this.sendJSON(res, 400, { error: `Unknown log type: ${logType}` });
        return;
    }

    if (!logPath) {
      this.sendJSON(res, 404, { error: `No log file found for ${logType}` });
      return;
    }

    try {
      const content = await this.readLastLines(logPath, lines);
      this.sendJSON(res, 200, {
        success: true,
        logType,
        file: logPath,
        lines: content.length,
        content
      });
    } catch (error) {
      this.sendJSON(res, 500, { error: `Failed to read log: ${error.message}` });
    }
  }

  async handleJournalLog(serviceName, lines, res) {
    try {
      const result = await this.execCommand('journalctl', [
        '-u', serviceName,
        '-n', String(lines),
        '--no-pager',
        '-o', 'short-iso'
      ]);
      const content = result.stdout.split('\n').filter(l => l.length > 0);
      this.sendJSON(res, 200, {
        success: true,
        logType: 'stats-service',
        service: serviceName,
        lines: content.length,
        content
      });
    } catch (error) {
      this.sendJSON(res, 500, { error: `Failed to read journal: ${error.message}` });
    }
  }

  // =========================================================================
  // Anticheat
  // =========================================================================

  handleAnticheat(res) {
    if (!this.latestRavenStats) {
      this.sendJSON(res, 200, {
        success: true,
        message: 'No Raven AC stats received yet',
        stats: null
      });
      return;
    }

    this.sendJSON(res, 200, {
      success: true,
      stats: this.latestRavenStats
    });
  }

  // =========================================================================
  // Player management (proxy to RconManager)
  // =========================================================================

  getRconCommands() {
    return this.app.rconCommands || null;
  }

  async handleGetPlayers(res) {
    const cmds = this.getRconCommands();
    if (!cmds) {
      this.sendJSON(res, 503, { error: 'RconManager not available' });
      return;
    }
    const result = await cmds.getPlayers();
    this.sendJSON(res, result.success ? 200 : 500, result);
  }

  async handleKickPlayer(req, res) {
    const cmds = this.getRconCommands();
    if (!cmds) {
      this.sendJSON(res, 503, { error: 'RconManager not available' });
      return;
    }
    const body = await this.parseBody(req);
    if (!body.playerId && body.playerId !== 0) {
      this.sendJSON(res, 400, { error: 'Missing required field: playerId' });
      return;
    }
    const result = await cmds.kickPlayer(body.playerId, body.reason || 'Kicked by admin');
    this.sendJSON(res, result.success ? 200 : 500, result);
  }

  async handleBanPlayer(req, res) {
    const cmds = this.getRconCommands();
    if (!cmds) {
      this.sendJSON(res, 503, { error: 'RconManager not available' });
      return;
    }
    const body = await this.parseBody(req);
    if (!body.playerId && body.playerId !== 0) {
      this.sendJSON(res, 400, { error: 'Missing required field: playerId' });
      return;
    }
    const result = await cmds.banPlayer(body.playerId, body.minutes || 0, body.reason || 'Banned by admin');
    this.sendJSON(res, result.success ? 200 : 500, result);
  }

  async handleUnbanPlayer(req, res) {
    const cmds = this.getRconCommands();
    if (!cmds) {
      this.sendJSON(res, 503, { error: 'RconManager not available' });
      return;
    }
    const body = await this.parseBody(req);
    if (body.banIndex === undefined) {
      this.sendJSON(res, 400, { error: 'Missing required field: banIndex' });
      return;
    }
    const result = await cmds.removeBan(body.banIndex);
    this.sendJSON(res, result.success ? 200 : 500, result);
  }

  async handleGetBans(res) {
    const cmds = this.getRconCommands();
    if (!cmds) {
      this.sendJSON(res, 503, { error: 'RconManager not available' });
      return;
    }
    const result = await cmds.getBans();
    this.sendJSON(res, result.success ? 200 : 500, result);
  }

  async handleBroadcast(req, res) {
    const cmds = this.getRconCommands();
    if (!cmds) {
      this.sendJSON(res, 503, { error: 'RconManager not available' });
      return;
    }
    const body = await this.parseBody(req);
    if (!body.message) {
      this.sendJSON(res, 400, { error: 'Missing required field: message' });
      return;
    }
    const result = await cmds.broadcast(body.message);
    this.sendJSON(res, result.success ? 200 : 500, result);
  }

  // =========================================================================
  // Helpers
  // =========================================================================

  sendJSON(res, status, data) {
    res.writeHead(status, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(data));
  }

  parseBody(req) {
    return new Promise((resolve, reject) => {
      let body = '';
      req.on('data', chunk => {
        body += chunk;
        // Limit body size to 1MB
        if (body.length > 1048576) {
          reject(new Error('Request body too large'));
        }
      });
      req.on('end', () => {
        try {
          resolve(body ? JSON.parse(body) : {});
        } catch (e) {
          reject(new Error('Invalid JSON'));
        }
      });
      req.on('error', reject);
    });
  }

  /**
   * Execute a command and return { stdout, stderr }
   */
  execCommand(cmd, args = [], options = {}) {
    return new Promise((resolve, reject) => {
      const timeout = options.timeout || 30000;
      execFile(cmd, args, { timeout, maxBuffer: 10 * 1024 * 1024 }, (error, stdout, stderr) => {
        if (error) {
          reject(new Error(`${cmd} ${args.join(' ')} failed: ${error.message}\n${stderr || ''}`));
          return;
        }
        resolve({ stdout: stdout.trim(), stderr: stderr.trim() });
      });
    });
  }

  /**
   * Check if a systemd service is active
   */
  async isServiceActive(serviceName) {
    try {
      const result = await this.execCommand('sudo', ['/usr/bin/systemctl', 'is-active', serviceName]);
      return result.stdout === 'active';
    } catch {
      return false;
    }
  }

  /**
   * Get systemd service status (multi-line output)
   */
  async getServiceStatus(serviceName) {
    try {
      const result = await this.execCommand('sudo', ['/usr/bin/systemctl', 'status', serviceName]);
      return result.stdout;
    } catch (error) {
      // systemctl status returns non-zero for inactive services
      return error.message;
    }
  }

  /**
   * Get disk usage for the home partition
   */
  async getDiskUsage() {
    try {
      const result = await this.execCommand('df', ['-h', '/home']);
      const lines = result.stdout.split('\n');
      if (lines.length >= 2) {
        const parts = lines[1].split(/\s+/);
        return {
          filesystem: parts[0],
          size: parts[1],
          used: parts[2],
          available: parts[3],
          usagePercent: parts[4]
        };
      }
    } catch {
      // ignore
    }
    return null;
  }

  /**
   * Read the last N lines of a file
   */
  async readLastLines(filePath, lineCount) {
    return new Promise((resolve, reject) => {
      fs.stat(filePath, (err, stats) => {
        if (err) { reject(err); return; }

        // For small files, read the whole thing
        if (stats.size < 1024 * 1024) {
          fs.readFile(filePath, 'utf8', (readErr, data) => {
            if (readErr) { reject(readErr); return; }
            const lines = data.split('\n').filter(l => l.length > 0);
            resolve(lines.slice(-lineCount));
          });
          return;
        }

        // For large files, read from the end
        const bufferSize = Math.min(stats.size, lineCount * 500); // estimate ~500 bytes per line
        const buffer = Buffer.alloc(bufferSize);
        const fd = fs.openSync(filePath, 'r');
        const startPos = Math.max(0, stats.size - bufferSize);

        fs.read(fd, buffer, 0, bufferSize, startPos, (readErr, bytesRead) => {
          fs.closeSync(fd);
          if (readErr) { reject(readErr); return; }

          const content = buffer.slice(0, bytesRead).toString('utf8');
          const lines = content.split('\n').filter(l => l.length > 0);
          resolve(lines.slice(-lineCount));
        });
      });
    });
  }

  /**
   * Find the latest Arma console.log in the most recent log directory
   */
  findLatestArmaLog() {
    try {
      const entries = fs.readdirSync(this.armaLogDir)
        .filter(e => e.startsWith('logs_'))
        .sort()
        .reverse();

      for (const dir of entries) {
        const consolePath = path.join(this.armaLogDir, dir, 'console.log');
        if (fs.existsSync(consolePath)) {
          return consolePath;
        }
      }
    } catch {
      // ignore
    }
    return null;
  }

  /**
   * Find the latest stats collector log
   */
  findLatestStatsLog() {
    try {
      const entries = fs.readdirSync(this.statsLogDir)
        .filter(e => e.endsWith('.log'))
        .sort()
        .reverse();

      if (entries.length > 0) {
        return path.join(this.statsLogDir, entries[0]);
      }
    } catch {
      // ignore
    }
    return null;
  }

  /**
   * Redact sensitive fields from a config object (dot-notation paths)
   */
  redactConfig(config, fields) {
    const clone = JSON.parse(JSON.stringify(config));
    for (const field of fields) {
      const parts = field.split('.');
      let obj = clone;
      for (let i = 0; i < parts.length - 1; i++) {
        if (obj && typeof obj === 'object' && parts[i] in obj) {
          obj = obj[parts[i]];
        } else {
          obj = null;
          break;
        }
      }
      if (obj && typeof obj === 'object') {
        const lastKey = parts[parts.length - 1];
        if (lastKey in obj) {
          obj[lastKey] = '***REDACTED***';
        }
      }
    }
    return clone;
  }

  /**
   * Merge back redacted fields: if new config has "***REDACTED***" for a field,
   * keep the value from the existing config.
   */
  mergeRedactedFields(newConfig, existingConfig) {
    const merged = JSON.parse(JSON.stringify(newConfig));

    const walk = (newObj, existObj) => {
      if (!newObj || !existObj || typeof newObj !== 'object' || typeof existObj !== 'object') return;
      for (const key of Object.keys(newObj)) {
        if (newObj[key] === '***REDACTED***' && key in existObj) {
          newObj[key] = existObj[key];
        } else if (typeof newObj[key] === 'object' && typeof existObj[key] === 'object' && !Array.isArray(newObj[key])) {
          walk(newObj[key], existObj[key]);
        }
      }
    };

    walk(merged, existingConfig);
    return merged;
  }

  /**
   * Validate Arma server config for required fields
   */
  validateArmaConfig(config) {
    const errors = [];

    if (!config.bindAddress) errors.push('Missing bindAddress');
    if (!config.bindPort) errors.push('Missing bindPort');

    if (!config.rcon) {
      errors.push('Missing rcon section');
    } else {
      if (!config.rcon.password) errors.push('Empty rcon.password is not allowed');
      if (!config.rcon.port) errors.push('Missing rcon.port');
    }

    if (!config.game) {
      errors.push('Missing game section');
    } else {
      if (!config.game.maxPlayers) errors.push('Missing game.maxPlayers');
      if (!Array.isArray(config.game.mods)) errors.push('Missing or invalid game.mods array');
      if (!config.game.scenarioId) errors.push('Missing game.scenarioId');
    }

    return { valid: errors.length === 0, errors };
  }

  /**
   * Atomic JSON write: tmp file → backup → rename
   */
  async atomicWriteJSON(filePath, data) {
    const tmpPath = filePath + '.tmp';
    const bakPath = filePath + '.bak';
    const json = JSON.stringify(data, null, 2) + '\n';

    // Write to tmp
    fs.writeFileSync(tmpPath, json, 'utf8');

    // Verify the tmp file is valid JSON
    const verify = JSON.parse(fs.readFileSync(tmpPath, 'utf8'));
    if (!verify) throw new Error('Written file is not valid JSON');

    // Backup existing
    if (fs.existsSync(filePath)) {
      fs.copyFileSync(filePath, bakPath);
    }

    // Rename tmp to original
    fs.renameSync(tmpPath, filePath);
  }

  // =========================================================================
  // Unmount
  // =========================================================================

  async unmount() {
    if (this.server) {
      this.server.close();
    }
    this.logger.info('ServerManager plugin unmounted');
  }
}

module.exports = ServerManager;
