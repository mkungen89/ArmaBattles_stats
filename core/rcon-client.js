/**
 * BattlEye RCON Client for Arma Reforger
 * Implements the BattlEye RCON protocol over UDP
 */

const dgram = require('dgram');
const EventEmitter = require('events');

class RconClient extends EventEmitter {
  constructor(host, port, password, logger) {
    super();

    this.host = host;
    this.port = port;
    this.password = password;
    this.logger = logger;

    this.socket = null;
    this.connected = false;
    this.authenticated = false;
    this.sequenceNumber = 0;
    this.keepAliveInterval = null;
    this.reconnectTimeout = null;
    this.pendingCommands = new Map();
    this.lastPacketTime = Date.now();
    this.commandOutputBuffer = '';
    this.commandOutputTimeout = null;

    // BattlEye packet types
    this.PACKET_TYPE = {
      LOGIN: 0x00,
      COMMAND: 0x01,
      MESSAGE: 0x02
    };
  }

  /**
   * Connect to the RCON server
   */
  async connect() {
    return new Promise((resolve, reject) => {
      if (this.connected) {
        resolve();
        return;
      }

      this.socket = dgram.createSocket('udp4');

      this.socket.on('message', (msg) => this.handleMessage(msg));

      this.socket.on('error', (err) => {
        this.logger.error('RCON socket error:', err.message);
        this.emit('error', err);
        this.handleDisconnect();
      });

      this.socket.on('close', () => {
        this.logger.verbose('RCON socket closed');
        this.handleDisconnect();
      });

      // Bind socket and send login
      this.socket.bind(() => {
        this.connected = true;
        this.logger.verbose(`RCON: Connecting to ${this.host}:${this.port}`);

        // Send login packet
        this.sendLogin()
          .then(() => {
            this.startKeepAlive();
            resolve();
          })
          .catch(reject);
      });
    });
  }

  /**
   * Send login packet
   */
  async sendLogin() {
    return new Promise((resolve, reject) => {
      const timeout = setTimeout(() => {
        reject(new Error('RCON login timeout'));
      }, 5000);

      this.once('authenticated', () => {
        clearTimeout(timeout);
        resolve();
      });

      this.once('authFailed', () => {
        clearTimeout(timeout);
        reject(new Error('RCON authentication failed'));
      });

      const packet = this.buildLoginPacket(this.password);
      this.sendPacket(packet);
    });
  }

  /**
   * Build a login packet
   */
  buildLoginPacket(password) {
    const header = Buffer.from('BE');
    const checksum = this.calculateCRC32(Buffer.concat([
      Buffer.from([0xFF, this.PACKET_TYPE.LOGIN]),
      Buffer.from(password, 'utf8')
    ]));

    return Buffer.concat([
      header,
      checksum,
      Buffer.from([0xFF, this.PACKET_TYPE.LOGIN]),
      Buffer.from(password, 'utf8')
    ]);
  }

  /**
   * Build a command packet
   */
  buildCommandPacket(command) {
    const seq = this.sequenceNumber++ & 0xFF;
    const payload = Buffer.concat([
      Buffer.from([0xFF, this.PACKET_TYPE.COMMAND, seq]),
      Buffer.from(command, 'utf8')
    ]);

    const checksum = this.calculateCRC32(payload);

    return {
      packet: Buffer.concat([Buffer.from('BE'), checksum, payload]),
      sequence: seq
    };
  }

  /**
   * Build an acknowledge packet for server messages
   */
  buildAckPacket(sequence) {
    const payload = Buffer.from([0xFF, this.PACKET_TYPE.MESSAGE, sequence]);
    const checksum = this.calculateCRC32(payload);

    return Buffer.concat([Buffer.from('BE'), checksum, payload]);
  }

  /**
   * Send a packet
   */
  sendPacket(packet) {
    if (!this.socket || !this.connected) {
      this.logger.warn('RCON: Cannot send packet, not connected');
      return;
    }

    this.socket.send(packet, this.port, this.host, (err) => {
      if (err) {
        this.logger.error('RCON send error:', err.message);
      }
    });
  }

  /**
   * Handle incoming messages
   */
  handleMessage(msg) {
    this.lastPacketTime = Date.now();

    this.logger.info(`RCON: Received ${msg.length} bytes: ${msg.toString('hex').substring(0, 100)}`);

    // Verify header
    if (msg.length < 7 || msg.toString('utf8', 0, 2) !== 'BE') {
      this.logger.warn('RCON: Invalid packet header');
      return;
    }

    // Extract checksum and payload
    const receivedChecksum = msg.slice(2, 6);
    const payload = msg.slice(6);

    // Verify checksum
    const calculatedChecksum = this.calculateCRC32(payload);
    if (!receivedChecksum.equals(calculatedChecksum)) {
      this.logger.verbose(`RCON: Checksum mismatch - received: ${receivedChecksum.toString('hex')}, calculated: ${calculatedChecksum.toString('hex')}`);
      // Try to process anyway for debugging
    }

    // Parse packet type
    if (payload[0] !== 0xFF) {
      this.logger.warn('RCON: Invalid packet format');
      return;
    }

    const packetType = payload[1];

    switch (packetType) {
      case this.PACKET_TYPE.LOGIN:
        this.handleLoginResponse(payload);
        break;
      case this.PACKET_TYPE.COMMAND:
        this.handleCommandResponse(payload);
        break;
      case this.PACKET_TYPE.MESSAGE:
        this.handleServerMessage(payload);
        break;
      default:
        this.logger.verbose(`RCON: Unknown packet type: ${packetType}`);
    }
  }

  /**
   * Handle login response
   */
  handleLoginResponse(payload) {
    const result = payload[2];

    if (result === 0x01) {
      this.authenticated = true;
      this.logger.info('RCON: Successfully authenticated');
      this.emit('authenticated');
    } else {
      this.authenticated = false;
      this.logger.error('RCON: Authentication failed');
      this.emit('authFailed');
    }
  }

  /**
   * Handle command response
   */
  handleCommandResponse(payload) {
    const sequence = payload[2];
    const response = payload.slice(3).toString('utf8');

    this.logger.verbose(`RCON: Command ack seq=${sequence}, length=${response.length}`);

    // For Arma Reforger, command responses are usually empty acks
    // The actual data comes as server messages, so we delay resolving
    const pending = this.pendingCommands.get(sequence);
    if (pending) {
      // If response has data, resolve immediately
      if (response.length > 0) {
        pending.resolve(response);
        this.pendingCommands.delete(sequence);
      } else {
        // Empty ack - wait for server messages with actual data
        // Set a timeout to resolve with buffered output
        if (this.commandOutputTimeout) {
          clearTimeout(this.commandOutputTimeout);
        }
        this.commandOutputTimeout = setTimeout(() => {
          const output = this.commandOutputBuffer;
          this.commandOutputBuffer = '';
          pending.resolve(output);
          this.pendingCommands.delete(sequence);
        }, 500);
      }
    }

    this.emit('commandResponse', { sequence, response });
  }

  /**
   * Handle server message (broadcasts, etc)
   */
  handleServerMessage(payload) {
    const sequence = payload[2];

    // Send acknowledgement
    const ack = this.buildAckPacket(sequence);
    this.sendPacket(ack);

    let message = '';

    // Check if this is a multi-part message
    if (payload.length > 4 && payload[3] === 0x00) {
      // Multi-part message header
      const totalParts = payload[4];
      const partIndex = payload[5];
      message = payload.slice(6).toString('utf8');

      this.emit('serverMessage', {
        sequence,
        message,
        multiPart: true,
        part: partIndex,
        total: totalParts
      });
    } else {
      message = payload.slice(3).toString('utf8');
      this.emit('serverMessage', { sequence, message, multiPart: false });
    }

    // Check if this is command output (not a player event)
    // Buffer it for the pending command response
    if (this.pendingCommands.size > 0 && message.length > 0) {
      // Skip "Processing Command:" messages as they're just acknowledgments
      if (!message.startsWith('Processing Command:')) {
        if (this.commandOutputBuffer.length > 0) {
          this.commandOutputBuffer += '\n';
        }
        this.commandOutputBuffer += message;
        this.logger.verbose(`RCON: Buffered output: "${message.substring(0, 100)}"`);
      }
    }

    // Parse different message types for events
    this.parseServerMessage(message);
  }

  /**
   * Parse server messages for specific events
   */
  parseServerMessage(message) {
    // Player connect
    if (message.includes('connected')) {
      this.emit('playerConnect', message);
    }
    // Player disconnect
    else if (message.includes('disconnected')) {
      this.emit('playerDisconnect', message);
    }
    // Chat message
    else if (message.startsWith('(') && message.includes(')')) {
      this.emit('chatMessage', message);
    }
    // Admin/RCon message
    else if (message.startsWith('RCon')) {
      this.emit('rconMessage', message);
    }
  }

  /**
   * Send a command and wait for response
   */
  async sendCommand(command) {
    if (!this.authenticated) {
      throw new Error('RCON: Not authenticated');
    }

    return new Promise((resolve, reject) => {
      const { packet, sequence } = this.buildCommandPacket(command);

      const timeout = setTimeout(() => {
        this.pendingCommands.delete(sequence);
        reject(new Error(`RCON command timeout: ${command}`));
      }, 10000);

      this.pendingCommands.set(sequence, {
        resolve: (response) => {
          clearTimeout(timeout);
          resolve(response);
        },
        reject,
        command
      });

      this.sendPacket(packet);
      this.logger.verbose(`RCON: Sent command: ${command}`);
    });
  }

  /**
   * Start keep-alive timer
   */
  startKeepAlive() {
    if (this.keepAliveInterval) {
      clearInterval(this.keepAliveInterval);
    }

    this.keepAliveInterval = setInterval(() => {
      // Check if connection is stale
      if (Date.now() - this.lastPacketTime > 45000) {
        this.logger.warn('RCON: Connection stale, reconnecting...');
        this.reconnect();
        return;
      }

      // Send empty command as keep-alive
      if (this.authenticated) {
        this.sendCommand('').catch(() => {});
      }
    }, 30000);
  }

  /**
   * Handle disconnection
   */
  handleDisconnect() {
    this.connected = false;
    this.authenticated = false;

    if (this.keepAliveInterval) {
      clearInterval(this.keepAliveInterval);
      this.keepAliveInterval = null;
    }

    // Clear pending commands
    for (const [seq, pending] of this.pendingCommands) {
      pending.reject(new Error('RCON disconnected'));
    }
    this.pendingCommands.clear();

    this.emit('disconnected');
  }

  /**
   * Reconnect to server
   */
  async reconnect() {
    this.disconnect();

    // Wait before reconnecting
    await new Promise(resolve => setTimeout(resolve, 5000));

    try {
      await this.connect();
      this.logger.info('RCON: Reconnected successfully');
      this.emit('reconnected');
    } catch (error) {
      this.logger.error('RCON: Reconnection failed:', error.message);
      // Schedule another reconnect attempt
      this.reconnectTimeout = setTimeout(() => this.reconnect(), 30000);
    }
  }

  /**
   * Disconnect from server
   */
  disconnect() {
    if (this.keepAliveInterval) {
      clearInterval(this.keepAliveInterval);
      this.keepAliveInterval = null;
    }

    if (this.reconnectTimeout) {
      clearTimeout(this.reconnectTimeout);
      this.reconnectTimeout = null;
    }

    if (this.socket) {
      this.socket.close();
      this.socket = null;
    }

    this.connected = false;
    this.authenticated = false;
  }

  /**
   * Calculate CRC32 checksum (BattlEye uses CRC32)
   */
  calculateCRC32(data) {
    let crc = 0xFFFFFFFF >>> 0;

    for (let i = 0; i < data.length; i++) {
      crc = (crc ^ data[i]) >>> 0;
      for (let j = 0; j < 8; j++) {
        crc = ((crc >>> 1) ^ ((crc & 1) ? 0xEDB88320 : 0)) >>> 0;
      }
    }

    crc = (crc ^ 0xFFFFFFFF) >>> 0;

    const buffer = Buffer.alloc(4);
    buffer.writeUInt32LE(crc, 0);
    return buffer;
  }

  // =====================================
  // High-level RCON commands
  // =====================================

  /**
   * Get list of players
   */
  async getPlayers() {
    const response = await this.sendCommand('players');
    return this.parsePlayersResponse(response);
  }

  /**
   * Parse players response
   */
  parsePlayersResponse(response) {
    const players = [];
    const lines = response.split('\n');

    for (const line of lines) {
      // Skip header line
      if (line.includes('[Player#]') || line.trim() === '') {
        continue;
      }

      // Arma Reforger format: "ID ; UID ; Name"
      const parts = line.split(' ; ');
      if (parts.length >= 3) {
        players.push({
          id: parseInt(parts[0].trim()),
          guid: parts[1].trim(),
          name: parts[2].trim(),
          ip: '' // Arma Reforger doesn't show IP in players list
        });
      }
    }

    return players;
  }

  /**
   * Kick a player (Arma Reforger format: #kick <playerId>)
   */
  async kickPlayer(playerId, reason = '') {
    return await this.sendCommand(`#kick ${playerId}`);
  }

  /**
   * Ban a player (Arma Reforger format: #ban create <playerId> <duration> <reason>)
   * Duration is in seconds (0 = permanent)
   */
  async banPlayer(playerId, minutes = 0, reason = '') {
    const seconds = minutes * 60;
    if (reason) {
      return await this.sendCommand(`#ban create ${playerId} ${seconds} ${reason}`);
    }
    return await this.sendCommand(`#ban create ${playerId} ${seconds}`);
  }

  /**
   * Send global message - NOT SUPPORTED in Arma Reforger RCON
   */
  async say(message) {
    return 'Global chat not supported via RCON in Arma Reforger';
  }

  /**
   * Send message to specific player - NOT SUPPORTED in Arma Reforger RCON
   */
  async sayPlayer(playerId, message) {
    return 'Player messaging not supported via RCON in Arma Reforger';
  }

  /**
   * Get list of bans (Arma Reforger format: #ban list <page>)
   */
  async getBans(page = 0) {
    return await this.sendCommand(`#ban list ${page}`);
  }

  /**
   * Remove a ban (Arma Reforger format: #ban remove <identityId>)
   */
  async removeBan(identityId) {
    return await this.sendCommand(`#ban remove ${identityId}`);
  }

  /**
   * Get list of admins - NOT AVAILABLE in Arma Reforger
   */
  async getAdmins() {
    return 'Admins list not available via RCON in Arma Reforger';
  }

  /**
   * Get mission list
   */
  async getMissions() {
    return await this.sendCommand('#missions');
  }

  /**
   * Shutdown server
   */
  async shutdown() {
    return await this.sendCommand('#shutdown');
  }

  /**
   * Restart server
   */
  async restart() {
    return await this.sendCommand('#restart');
  }

  /**
   * Check if connected and authenticated
   */
  isReady() {
    return this.connected && this.authenticated;
  }
}

module.exports = RconClient;
