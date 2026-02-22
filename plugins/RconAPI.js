/**
 * RconAPI Plugin
 * Exposes RCON commands via HTTP API for the Laravel admin panel
 */

const http = require('http');

class RconAPI {
  constructor(app, options) {
    this.app = app;
    this.options = options;
    this.logger = app.logger;
    this.server = null;
    this.port = options.port || 3001;
    this.apiKey = options.apiKey || app.config.api.apiKey;
  }

  async mount() {
    this.server = http.createServer((req, res) => this.handleRequest(req, res));

    this.server.listen(this.port, '0.0.0.0', () => {
      this.logger.info(`RconAPI: HTTP server listening on port ${this.port}`);
    });

    this.server.on('error', (err) => {
      this.logger.error('RconAPI: Server error:', err.message);
    });
  }

  /**
   * Handle incoming HTTP requests
   */
  async handleRequest(req, res) {
    // CORS headers
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

    if (req.method === 'OPTIONS') {
      res.writeHead(204);
      res.end();
      return;
    }

    // Check authorization
    const authHeader = req.headers.authorization;
    if (!authHeader || !this.validateAuth(authHeader)) {
      this.sendJSON(res, 401, { error: 'Unauthorized' });
      return;
    }

    // Parse URL
    const url = new URL(req.url, `http://${req.headers.host}`);
    const path = url.pathname;

    try {
      // Route requests
      if (req.method === 'GET') {
        await this.handleGet(path, url, res);
      } else if (req.method === 'POST') {
        const body = await this.parseBody(req);
        await this.handlePost(path, body, res);
      } else {
        this.sendJSON(res, 405, { error: 'Method not allowed' });
      }
    } catch (error) {
      this.logger.error('RconAPI: Request error:', error.message);
      this.sendJSON(res, 500, { error: error.message });
    }
  }

  /**
   * Validate authorization header
   */
  validateAuth(authHeader) {
    if (!authHeader.startsWith('Bearer ')) return false;
    const token = authHeader.substring(7);
    return token === this.apiKey;
  }

  /**
   * Parse request body
   */
  parseBody(req) {
    return new Promise((resolve, reject) => {
      let body = '';
      req.on('data', chunk => body += chunk);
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
   * Handle GET requests
   */
  async handleGet(path, url, res) {
    const rcon = this.app.rconClient;

    switch (path) {
      case '/rcon/status':
        this.sendJSON(res, 200, {
          connected: rcon && rcon.isReady(),
          server: {
            id: this.app.config.server.id,
            name: this.app.config.server.name,
            host: this.app.config.server.host,
            rconPort: this.app.config.server.rconPort
          }
        });
        break;

      case '/rcon/players':
        if (!rcon || !rcon.isReady()) {
          this.sendJSON(res, 503, { error: 'RCON not connected' });
          return;
        }
        try {
          const players = await rcon.getPlayers();
          this.sendJSON(res, 200, { success: true, players });
        } catch (error) {
          this.sendJSON(res, 500, { error: error.message });
        }
        break;

      case '/rcon/bans':
        if (!rcon || !rcon.isReady()) {
          this.sendJSON(res, 503, { error: 'RCON not connected' });
          return;
        }
        try {
          const response = await rcon.getBans();
          this.sendJSON(res, 200, { success: true, bans: response });
        } catch (error) {
          this.sendJSON(res, 500, { error: error.message });
        }
        break;

      case '/rcon/admins':
        if (!rcon || !rcon.isReady()) {
          this.sendJSON(res, 503, { error: 'RCON not connected' });
          return;
        }
        try {
          const response = await rcon.getAdmins();
          this.sendJSON(res, 200, { success: true, admins: response });
        } catch (error) {
          this.sendJSON(res, 500, { error: error.message });
        }
        break;

      case '/rcon/missions':
        if (!rcon || !rcon.isReady()) {
          this.sendJSON(res, 503, { error: 'RCON not connected' });
          return;
        }
        try {
          const response = await rcon.getMissions();
          this.sendJSON(res, 200, { success: true, missions: response });
        } catch (error) {
          this.sendJSON(res, 500, { error: error.message });
        }
        break;

      default:
        this.sendJSON(res, 404, { error: 'Not found' });
    }
  }

  /**
   * Handle POST requests
   */
  async handlePost(path, body, res) {
    const rcon = this.app.rconClient;

    if (!rcon || !rcon.isReady()) {
      this.sendJSON(res, 503, { error: 'RCON not connected' });
      return;
    }

    switch (path) {
      case '/rcon/command':
        // Execute raw RCON command
        if (!body.command) {
          this.sendJSON(res, 400, { error: 'Command required' });
          return;
        }
        try {
          const response = await rcon.sendCommand(body.command);
          this.logger.info(`RconAPI: Command executed: ${body.command}`);
          this.sendJSON(res, 200, { success: true, response });
        } catch (error) {
          this.sendJSON(res, 500, { error: error.message });
        }
        break;

      case '/rcon/kick':
        if (!body.playerId) {
          this.sendJSON(res, 400, { error: 'Player ID required' });
          return;
        }
        try {
          const response = await rcon.kickPlayer(body.playerId, body.reason || 'Kicked by admin');
          this.logger.info(`RconAPI: Kicked player ${body.playerId}: ${body.reason || 'No reason'}`);
          this.sendJSON(res, 200, { success: true, response });
        } catch (error) {
          this.sendJSON(res, 500, { error: error.message });
        }
        break;

      case '/rcon/ban':
        if (!body.playerId) {
          this.sendJSON(res, 400, { error: 'Player ID required' });
          return;
        }
        try {
          const response = await rcon.banPlayer(
            body.playerId,
            body.minutes || 0,
            body.reason || 'Banned by admin'
          );
          this.logger.info(`RconAPI: Banned player ${body.playerId} for ${body.minutes || 'permanent'} minutes`);
          this.sendJSON(res, 200, { success: true, response });
        } catch (error) {
          this.sendJSON(res, 500, { error: error.message });
        }
        break;

      case '/rcon/unban':
        if (body.banIndex === undefined) {
          this.sendJSON(res, 400, { error: 'Ban index required' });
          return;
        }
        try {
          const response = await rcon.removeBan(body.banIndex);
          this.logger.info(`RconAPI: Removed ban at index ${body.banIndex}`);
          this.sendJSON(res, 200, { success: true, response });
        } catch (error) {
          this.sendJSON(res, 500, { error: error.message });
        }
        break;

      case '/rcon/say':
        if (!body.message) {
          this.sendJSON(res, 400, { error: 'Message required' });
          return;
        }
        try {
          let response;
          if (body.playerId !== undefined) {
            response = await rcon.sayPlayer(body.playerId, body.message);
            this.logger.info(`RconAPI: Message to player ${body.playerId}: ${body.message}`);
          } else {
            response = await rcon.say(body.message);
            this.logger.info(`RconAPI: Broadcast: ${body.message}`);
          }
          this.sendJSON(res, 200, { success: true, response });
        } catch (error) {
          this.sendJSON(res, 500, { error: error.message });
        }
        break;

      default:
        this.sendJSON(res, 404, { error: 'Not found' });
    }
  }

  /**
   * Send JSON response
   */
  sendJSON(res, status, data) {
    res.writeHead(status, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(data));
  }

  async unmount() {
    if (this.server) {
      this.server.close();
    }
    this.logger.info('RconAPI plugin unmounted');
  }
}

module.exports = RconAPI;
