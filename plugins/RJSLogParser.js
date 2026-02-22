/**
 * RJSLogParser Plugin
 * Parses RJS Logger event files for detailed game events
 *
 * Handles:
 * - damageEvents.log (hit zones, damage amounts)
 * - chatEvents.log
 * - editorActionEvents.log (GM actions)
 * - editorDurationEvents.log (GM session times)
 * - serverStatusEvents.log
 * - warningEvents.log
 *
 * NOTE: Kills and playerJoined are handled by RJSSupportParser to avoid duplicates
 */

const fs = require('fs');
const path = require('path');
const readline = require('readline');

class RJSLogParser {
  constructor(app, options) {
    this.app = app;
    this.options = options;
    this.logger = app.logger;

    // RJS events directory
    this.eventsDir = options.eventsDir || '/home/steam/.config/ArmaReforgerServer/profile/RJS/events';

    // File watchers and positions
    this.watchers = {};
    this.filePositions = {};

    // Files to monitor
    this.logFiles = {
      damage: 'damageEvents.log',
      chat: 'chatEvents.log',
      editorAction: 'editorActionEvents.log',
      editorDuration: 'editorDurationEvents.log',
      serverStatus: 'serverStatusEvents.log',
      warning: 'warningEvents.log'
    };
  }

  async mount() {
    this.logger.info('RJSLogParser plugin mounted');
    this.logger.info(`Monitoring RJS events dir: ${this.eventsDir}`);

    // Start monitoring each log file based on options
    if (this.options.parseDamage !== false) {
      this.startWatching('damage');
    }
    if (this.options.parseChat !== false) {
      this.startWatching('chat');
    }
    if (this.options.parseEditorAction !== false) {
      this.startWatching('editorAction');
    }
    if (this.options.parseEditorDuration !== false) {
      this.startWatching('editorDuration');
    }
    if (this.options.parseServerStatus !== false) {
      this.startWatching('serverStatus');
    }
    if (this.options.parseWarning !== false) {
      this.startWatching('warning');
    }
  }

  startWatching(type) {
    const filename = this.logFiles[type];
    const filepath = path.join(this.eventsDir, filename);

    // Get current file size as starting position
    try {
      if (fs.existsSync(filepath)) {
        const stats = fs.statSync(filepath);
        this.filePositions[type] = stats.size;
      } else {
        this.filePositions[type] = 0;
        this.logger.warn(`RJSLogParser: ${filename} not found, will wait for it`);
      }
    } catch (e) {
      this.filePositions[type] = 0;
    }

    // Start watching for changes
    this.logger.info(`RJSLogParser: Watching ${filename}`);

    // Poll for new content every second
    this.watchers[type] = setInterval(() => {
      this.checkForNewContent(type, filepath);
    }, 1000);
  }

  async checkForNewContent(type, filepath) {
    try {
      if (!fs.existsSync(filepath)) return;

      const stats = fs.statSync(filepath);
      const currentSize = stats.size;
      const lastPosition = this.filePositions[type] || 0;

      // File was truncated (cleared), reset position
      if (currentSize < lastPosition) {
        this.filePositions[type] = 0;
        return;
      }

      // No new content
      if (currentSize === lastPosition) return;

      // Read new content
      const stream = fs.createReadStream(filepath, {
        start: lastPosition,
        end: currentSize - 1,
        encoding: 'utf8'
      });

      const rl = readline.createInterface({ input: stream });

      for await (const line of rl) {
        if (line.trim()) {
          this.parseLine(type, line.trim());
        }
      }

      this.filePositions[type] = currentSize;

    } catch (error) {
      this.logger.error(`RJSLogParser: Error reading ${type}:`, error.message);
    }
  }

  parseLine(type, line) {
    try {
      switch (type) {
        case 'damage':
          this.parseDamageEvent(line);
          break;
        case 'chat':
          this.parseChatEvent(line);
          break;
        case 'editorAction':
          this.parseEditorActionEvent(line);
          break;
        case 'editorDuration':
          this.parseEditorDurationEvent(line);
          break;
        case 'serverStatus':
          this.parseServerStatusEvent(line);
          break;
        case 'warning':
          this.parseWarningEvent(line);
          break;
      }
    } catch (error) {
      this.logger.error(`RJSLogParser: Error parsing ${type} line:`, error.message);
    }
  }

  parseDamageEvent(line) {
    // Format: [2026-02-05 13:35:34] DAMAGE = damageType = KINETIC, victimFaction = UNKNOWN, victimId = 0,
    // isFriendlyFire = false, weaponName = M16A2, hitZoneName = UPPERTORSO, killerName = ExiliM,
    // killerFaction = #AR-Faction_US, distance = 108.285, victimName = AI_Character,
    // killerBiId = a3918e8f-6b89-440c-bebf-4f2a018af702, damageAmount = 2.47525, victimBiId = AI/World, killerId = 1

    const timestampMatch = line.match(/\[(\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2})\]/);
    const timestamp = timestampMatch ? timestampMatch[1] : new Date().toISOString();

    const data = this.parseKeyValuePairs(line);

    const damageData = {
      timestamp,
      // Damage info
      damageType: data.damageType || 'Unknown',
      damageAmount: parseFloat(data.damageAmount) || 0,
      hitZoneName: data.hitZoneName || 'Unknown',
      // Attacker/Killer info
      killerName: data.killerName || 'Unknown',
      killerUuid: data.killerBiId || null,
      killerId: parseInt(data.killerId) || 0,
      killerFaction: data.killerFaction || 'Unknown',
      // Victim info
      victimName: data.victimName || 'Unknown',
      victimUuid: data.victimBiId || null,
      victimId: parseInt(data.victimId) || 0,
      victimFaction: data.victimFaction || 'Unknown',
      // Weapon and details
      weaponName: data.weaponName || 'Unknown',
      distance: parseFloat(data.distance) || 0,
      isFriendlyFire: data.isFriendlyFire === 'true'
    };

    // Only log significant damage events (not AI vs AI spam)
    if (damageData.killerId > 0 || damageData.victimId > 0) {
      this.logger.verbose(`RJS Damage: ${damageData.killerName} hit ${damageData.victimName} in ${damageData.hitZoneName} for ${damageData.damageAmount.toFixed(1)} dmg`);
    }

    this.app.emit('rjsDamage', damageData);
  }

  parseChatEvent(line) {
    // Format: [2026-02-05 13:00:00] CHAT = playerName = ExiliM, playerBiId = xxx, message = Hello, channel = Global
    const timestampMatch = line.match(/\[(\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2})\]/);
    const timestamp = timestampMatch ? timestampMatch[1] : new Date().toISOString();

    const data = this.parseKeyValuePairs(line);

    const chatData = {
      timestamp,
      playerName: data.playerName || 'Unknown',
      playerUuid: data.playerBiId || null,
      playerId: parseInt(data.playerId) || 0,
      message: data.message || '',
      channel: data.channel || 'Unknown'
    };

    this.logger.info(`RJS Chat: [${chatData.channel}] ${chatData.playerName}: ${chatData.message}`);

    this.app.emit('rjsChat', chatData);
  }

  parseEditorActionEvent(line) {
    // Format: [2026-02-05 13:37:36] EDITOR_ACTION = playerId = 1, playerGUID = xxx, action = SCR_HealEntitiesContextAction,
    // hoveredEntityComponentName = Rifleman, hoveredEntityComponentOwnerId = 1,
    // selectedEntityComponentsOwnersIds = 1, playerName = ExiliM, selectedEntityComponentsNames = Rifleman
    const timestampMatch = line.match(/\[(\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2})\]/);
    const timestamp = timestampMatch ? timestampMatch[1] : new Date().toISOString();

    const data = this.parseKeyValuePairs(line);

    const editorActionData = {
      timestamp,
      playerName: data.playerName || 'Unknown',
      playerUuid: data.playerGUID || null,
      playerId: parseInt(data.playerId) || 0,
      action: data.action || 'Unknown',
      hoveredEntityComponentName: data.hoveredEntityComponentName || null,
      hoveredEntityComponentOwnerId: parseInt(data.hoveredEntityComponentOwnerId) || 0,
      selectedEntityComponentsOwnersIds: data.selectedEntityComponentsOwnersIds || null,
      selectedEntityComponentsNames: data.selectedEntityComponentsNames || null
    };

    this.logger.info(`RJS Editor Action: ${editorActionData.playerName} performed ${editorActionData.action}`);

    this.app.emit('rjsEditorAction', editorActionData);
  }

  parseEditorDurationEvent(line) {
    // Format: [2026-02-05 13:31:20] GM_ENTER = playerId = 1, playerBiId = xxx, playerName = ExiliM
    // Format: [2026-02-05 13:31:56] GM_EXIT = playerId = 1, playerBiId = xxx, duration = 36, playerName = ExiliM
    const timestampMatch = line.match(/\[(\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2})\]/);
    const timestamp = timestampMatch ? timestampMatch[1] : new Date().toISOString();

    // Determine event type
    const eventTypeMatch = line.match(/\] (GM_ENTER|GM_EXIT) =/);
    const eventType = eventTypeMatch ? eventTypeMatch[1] : 'UNKNOWN';

    const data = this.parseKeyValuePairs(line);

    const editorDurationData = {
      timestamp,
      eventType,
      playerName: data.playerName || 'Unknown',
      playerUuid: data.playerBiId || null,
      playerId: parseInt(data.playerId) || 0,
      duration: parseInt(data.duration) || 0 // Only present in GM_EXIT
    };

    this.logger.info(`RJS GM: ${editorDurationData.playerName} ${eventType === 'GM_ENTER' ? 'entered' : `exited (${editorDurationData.duration}s)`} Game Master mode`);

    this.app.emit('rjsEditorDuration', editorDurationData);
  }

  parseServerStatusEvent(line) {
    const timestampMatch = line.match(/\[(\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2})\]/);
    const timestamp = timestampMatch ? timestampMatch[1] : new Date().toISOString();

    const eventTypeMatch = line.match(/\] (\w+) =/);
    const eventType = eventTypeMatch ? eventTypeMatch[1] : 'UNKNOWN';

    const data = this.parseKeyValuePairs(line);

    const serverStatusData = {
      timestamp,
      eventType,
      ...data
    };

    this.logger.info(`RJS Server Status: ${eventType}`);

    this.app.emit('rjsServerStatus', serverStatusData);
  }

  parseWarningEvent(line) {
    const timestampMatch = line.match(/\[(\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2})\]/);
    const timestamp = timestampMatch ? timestampMatch[1] : new Date().toISOString();

    const data = this.parseKeyValuePairs(line);

    const warningData = {
      timestamp,
      playerName: data.playerName || 'Unknown',
      playerUuid: data.playerBiId || null,
      playerId: parseInt(data.playerId) || 0,
      warningType: data.warningType || 'Unknown',
      message: data.message || ''
    };

    this.logger.warn(`RJS Warning: ${warningData.playerName} - ${warningData.warningType}: ${warningData.message}`);

    this.app.emit('rjsWarning', warningData);
  }

  parseKeyValuePairs(line) {
    const data = {};

    // Remove timestamp and event type prefix
    const content = line.replace(/^\[.*?\]\s*\w+\s*=\s*/, '');

    // Split by comma but be careful with values that contain commas
    const pairs = content.split(/,\s*(?=\w+\s*=)/);

    for (const pair of pairs) {
      const match = pair.match(/^(\w+)\s*=\s*(.+)$/);
      if (match) {
        const key = match[1].trim();
        const value = match[2].trim();
        data[key] = value;
      }
    }

    return data;
  }

  async unmount() {
    // Stop all watchers
    for (const [type, interval] of Object.entries(this.watchers)) {
      clearInterval(interval);
    }

    this.logger.info('RJSLogParser plugin unmounted');
  }
}

module.exports = RJSLogParser;
