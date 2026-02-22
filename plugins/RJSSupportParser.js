/**
 * RJSSupportParser Plugin
 * Parses ReforgerJS Support JSON event files
 *
 * Handles:
 * - kills.json (kills with vehicle info, positions)
 * - connections.json (connect/disconnect)
 * - bases.json (base capture/seized)
 * - building.json (building placements)
 * - consciousness.json (knocked/unconscious)
 * - distance.json (playtime, walking, vehicle usage)
 * - grenades.json (grenade throws)
 * - groups.json (squad join/leave)
 * - healing.json (bandage, morphine, etc.)
 * - shooting.json (rounds fired)
 * - xp.json (XP rewards)
 * - supplies.json (supply deliveries)
 * - gm.json (GM enter/exit sessions)
 */

const fs = require('fs');
const path = require('path');

class RJSSupportParser {
  constructor(app, options) {
    this.app = app;
    this.options = options;
    this.logger = app.logger;

    // RJSSupport events directory
    this.eventsDir = options.eventsDir || '/home/steam/.config/ArmaReforgerServer/profile/RJSSupport/events';

    // Track last processed line for each file
    this.filePositions = {};
    this.watchers = {};

    // JSON files to monitor
    this.jsonFiles = {
      kills: 'kills.json',
      connections: 'connections.json',
      bases: 'bases.json',
      building: 'building.json',
      consciousness: 'consciousness.json',
      distance: 'distance.json',
      grenades: 'grenades.json',
      groups: 'groups.json',
      healing: 'healing.json',
      shooting: 'shooting.json',
      xp: 'xp.json',
      supplies: 'supplies.json',
      gm: 'gm.json'
    };
  }

  async mount() {
    this.logger.info('RJSSupportParser plugin mounted');
    this.logger.info(`Monitoring RJSSupport events dir: ${this.eventsDir}`);

    // Start monitoring each JSON file based on options
    if (this.options.parseKills !== false) {
      this.startWatching('kills');
    }
    if (this.options.parseConnections !== false) {
      this.startWatching('connections');
    }
    if (this.options.parseBases !== false) {
      this.startWatching('bases');
    }
    if (this.options.parseBuilding !== false) {
      this.startWatching('building');
    }
    if (this.options.parseConsciousness !== false) {
      this.startWatching('consciousness');
    }
    if (this.options.parseDistance !== false) {
      this.startWatching('distance');
    }
    if (this.options.parseGrenades !== false) {
      this.startWatching('grenades');
    }
    if (this.options.parseGroups !== false) {
      this.startWatching('groups');
    }
    if (this.options.parseHealing !== false) {
      this.startWatching('healing');
    }
    if (this.options.parseShooting !== false) {
      this.startWatching('shooting');
    }
    if (this.options.parseXp !== false) {
      this.startWatching('xp');
    }
    if (this.options.parseSupplies !== false) {
      this.startWatching('supplies');
    }
    if (this.options.parseGm !== false) {
      this.startWatching('gm');
    }
  }

  startWatching(type) {
    const filename = this.jsonFiles[type];
    const filepath = path.join(this.eventsDir, filename);

    // Initialize position tracking
    this.filePositions[type] = { size: 0, lines: 0 };

    // Check current file state
    try {
      if (fs.existsSync(filepath)) {
        const content = fs.readFileSync(filepath, 'utf8');
        const lines = content.split('\n').filter(l => l.trim());
        this.filePositions[type] = {
          size: fs.statSync(filepath).size,
          lines: lines.length
        };
        this.logger.info(`RJSSupportParser: ${filename} has ${lines.length} existing entries`);
      }
    } catch (e) {
      this.logger.warn(`RJSSupportParser: ${filename} not found yet`);
    }

    // Poll for new content every 2 seconds
    this.watchers[type] = setInterval(() => {
      this.checkForNewContent(type, filepath);
    }, 2000);

    this.logger.info(`RJSSupportParser: Watching ${filename}`);
  }

  async checkForNewContent(type, filepath) {
    try {
      if (!fs.existsSync(filepath)) return;

      const stats = fs.statSync(filepath);
      const currentSize = stats.size;
      const lastSize = this.filePositions[type].size || 0;

      // No change
      if (currentSize === lastSize) return;

      // File was truncated/cleared
      if (currentSize < lastSize) {
        this.filePositions[type] = { size: 0, lines: 0 };
      }

      // Read entire file and process new lines
      const content = fs.readFileSync(filepath, 'utf8');
      const lines = content.split('\n').filter(l => l.trim());
      const lastLineCount = this.filePositions[type].lines || 0;

      // Process only new lines
      const newLines = lines.slice(lastLineCount);

      for (const line of newLines) {
        try {
          const data = JSON.parse(line);
          this.processEvent(type, data);
        } catch (e) {
          this.logger.error(`RJSSupportParser: Failed to parse JSON in ${type}: ${e.message}`);
        }
      }

      // Update position
      this.filePositions[type] = { size: currentSize, lines: lines.length };

    } catch (error) {
      this.logger.error(`RJSSupportParser: Error reading ${type}:`, error.message);
    }
  }

  processEvent(type, data) {
    switch (type) {
      case 'kills':
        this.processKill(data);
        break;
      case 'connections':
        this.processConnection(data);
        break;
      case 'bases':
        this.processBase(data);
        break;
      case 'building':
        this.processBuilding(data);
        break;
      case 'consciousness':
        this.processConsciousness(data);
        break;
      case 'distance':
        this.processDistance(data);
        break;
      case 'grenades':
        this.processGrenade(data);
        break;
      case 'groups':
        this.processGroup(data);
        break;
      case 'healing':
        this.processHealing(data);
        break;
      case 'shooting':
        this.processShooting(data);
        break;
      case 'xp':
        this.processXp(data);
        break;
      case 'supplies':
        this.processSupply(data);
        break;
      case 'gm':
        this.processGm(data);
        break;
    }
  }

  processKill(data) {
    // ReforgerJS Support kill data includes vehicle info!
    const killData = {
      timestamp: data.timestamp,
      eventType: data.type, // AI_KILL, PLAYER_KILL, etc.
      // Killer info
      killerName: data.killer_name,
      killerUuid: data.killer_uid,
      killerFaction: data.killer_faction,
      killerId: data.killer_id,
      killerPlatform: data.killer_platform,
      killerRole: data.killerRole,
      killerPosition: data.killerPosition,
      // Vehicle info
      killerInVehicle: data.killerInVehicle || false,
      killerVehicle: data.killerVehicle || null,
      killerVehiclePrefab: data.killerVehiclePrefab || null,
      isRoadkill: data.killerInVehicle && data.damageType === 'COLLISION' ? true : false,
      // Victim info
      victimName: data.victim_name,
      victimUuid: data.victim_uid,
      victimFaction: data.victim_faction,
      victimId: data.victim_id,
      victimIsAI: data.victimIsAI,
      victimRole: data.victimRole,
      victimPosition: data.victimPosition,
      victimPlatform: data.victim_platform,
      aiType: data.aiType,
      // Weapon info
      weapon: data.weapon,
      weaponType: data.weaponType,
      damageType: data.damageType,
      // Kill details
      distance: data.distance,
      isTeamkill: data.isTeamkill,
      isFriendlyKill: data.isFriendlyKill
    };

    this.logger.info(`RJSSupport Kill: ${killData.killerName} killed ${killData.victimIsAI ? 'AI' : killData.victimName} with ${killData.weapon}${killData.isRoadkill ? ` (ROADKILL with ${killData.killerVehicle})` : killData.killerVehicle ? ` (in ${killData.killerVehicle})` : ''}`);

    this.app.emit('rjsSupportKill', killData);
  }

  processConnection(data) {
    // CONNECT or DISCONNECT events
    const connectionData = {
      timestamp: data.timestamp,
      eventType: data.type, // CONNECT or DISCONNECT
      playerName: data.player_name,
      playerUuid: data.player_uid,
      playerId: data.player_id,
      playerPlatform: data.player_platform,
      playerFaction: data.player_faction,
      profileName: data.profileName || null
    };

    this.logger.info(`RJSSupport Connection: ${connectionData.playerName} ${connectionData.eventType === 'CONNECT' ? 'connected' : 'disconnected'}`);

    this.app.emit('rjsSupportConnection', connectionData);
  }

  processBase(data) {
    // BASE_SEIZED or BASE_CAPTURE events
    const baseData = {
      timestamp: data.timestamp,
      eventType: data.type, // BASE_SEIZED, BASE_CAPTURE
      baseName: data.baseName || null,
      position: data.position || null,
      // For BASE_SEIZED (individual player)
      playerName: data.player_name || null,
      playerUuid: data.player_uid || null,
      playerId: data.player_id || null,
      playerFaction: data.player_faction || null,
      xpAwarded: data.xpAwarded || 0,
      // For BASE_CAPTURE (team event)
      capturingFaction: data.capturingFaction || null,
      previousFaction: data.previousFaction || null,
      playerCount: data.playerCount || 0,
      playerIds: data.playerIds || null,
      playerNames: data.playerNames || null
    };

    this.logger.info(`RJSSupport Base: ${baseData.eventType} - ${baseData.baseName || 'Unknown'} by ${baseData.playerName || baseData.capturingFaction}`);

    this.app.emit('rjsSupportBase', baseData);
  }

  processBuilding(data) {
    // BUILDING_PLACED events
    const buildingData = {
      timestamp: data.timestamp,
      eventType: data.type, // BUILDING_PLACED
      playerName: data.player_name,
      playerUuid: data.player_uid,
      playerId: data.player_id,
      playerPlatform: data.player_platform,
      playerFaction: data.player_faction,
      compositionName: data.compositionName,
      compositionType: data.compositionType,
      prefabID: data.prefabID,
      provider: data.provider,
      position: data.position
    };

    this.logger.info(`RJSSupport Building: ${buildingData.playerName} placed ${buildingData.compositionName}`);

    this.app.emit('rjsSupportBuilding', buildingData);
  }

  processConsciousness(data) {
    // CONSCIOUSNESS_CHANGED or KNOCKED events
    const consciousnessData = {
      timestamp: data.timestamp,
      eventType: data.type, // CONSCIOUSNESS_CHANGED, KNOCKED
      // Victim info
      playerName: data.player_name || data.victim_name,
      playerUuid: data.player_uid || data.victim_uid,
      playerId: data.player_id || data.victim_id,
      playerFaction: data.player_faction || data.victim_faction,
      state: data.state || null, // CONSCIOUS, UNCONSCIOUS
      position: data.position,
      // Knocker info (for KNOCKED events)
      knockerName: data.knocker_name || null,
      knockerUuid: data.knocker_uid || null,
      knockerId: data.knocker_id || null,
      knockerFaction: data.knocker_faction || null,
      isFriendlyKnock: data.isFriendlyKnock || false,
      isSelfKnock: data.isSelfKnock || false
    };

    this.logger.info(`RJSSupport Consciousness: ${consciousnessData.playerName} ${consciousnessData.state || consciousnessData.eventType}`);

    this.app.emit('rjsSupportConsciousness', consciousnessData);
  }

  processDistance(data) {
    // PLAYTIME data with vehicle usage and walking distance
    if (data.type !== 'PLAYTIME') return;

    const distanceData = {
      timestamp: data.timestamp,
      playerName: data.player_name,
      playerUuid: data.player_uid,
      playerId: data.player_id,
      playerPlatform: data.player_platform,
      playerFaction: data.player_faction,
      // Walking stats
      walkingDistance: data.walkingDistance || 0,
      walkingTimeSeconds: data.walkingTimeSeconds || 0,
      // Vehicle usage array
      vehicles: (data.vehicles || []).map(v => ({
        vehicle: v.vehicle,
        role: v.role,
        seat: v.seat,
        distance: v.distance || 0,
        timeSeconds: v.timeSeconds || 0,
        active: v.active || false
      })),
      isFinalLog: data.isFinalLog || false
    };

    // Calculate totals
    distanceData.totalVehicleDistance = distanceData.vehicles.reduce((sum, v) => sum + v.distance, 0);
    distanceData.totalVehicleTime = distanceData.vehicles.reduce((sum, v) => sum + v.timeSeconds, 0);

    this.logger.info(`RJSSupport Distance: ${distanceData.playerName} - Walk: ${distanceData.walkingDistance.toFixed(0)}m, Vehicles: ${distanceData.totalVehicleDistance.toFixed(0)}m`);

    this.app.emit('rjsSupportDistance', distanceData);
  }

  processGrenade(data) {
    if (data.type !== 'GRENADE') return;

    const grenadeData = {
      timestamp: data.timestamp,
      playerName: data.player_name,
      playerUuid: data.player_uid,
      playerId: data.player_id,
      playerPlatform: data.player_platform,
      playerFaction: data.player_faction,
      grenadeType: data.grenadeType,
      position: data.position
    };

    this.logger.info(`RJSSupport Grenade: ${grenadeData.playerName} threw ${grenadeData.grenadeType}`);

    this.app.emit('rjsSupportGrenade', grenadeData);
  }

  processGroup(data) {
    // GROUP_JOINED or GROUP_LEFT events
    const groupData = {
      timestamp: data.timestamp,
      eventType: data.type, // GROUP_JOINED, GROUP_LEFT
      playerName: data.player_name,
      playerUuid: data.player_uid,
      playerId: data.player_id,
      playerFaction: data.player_faction,
      groupName: data.groupName
    };

    this.logger.info(`RJSSupport Group: ${groupData.playerName} ${groupData.eventType === 'GROUP_JOINED' ? 'joined' : 'left'} ${groupData.groupName}`);

    this.app.emit('rjsSupportGroup', groupData);
  }

  processHealing(data) {
    if (data.type !== 'HEALING') return;

    const healingData = {
      timestamp: data.timestamp,
      // Healer info
      healerName: data.healer_name,
      healerUuid: data.healer_uid,
      healerId: data.healer_id,
      healerPlatform: data.healer_platform,
      healerFaction: data.healer_faction,
      // Patient info
      patientName: data.patient_name,
      patientUuid: data.patient_uid,
      patientId: data.patient_id,
      patientPlatform: data.patient_platform,
      patientFaction: data.patient_faction,
      patientIsAI: data.patientIsAI || false,
      // Healing details
      action: data.action, // BANDAGE, MORPHINE, TOURNIQUET, SALINE
      item: data.item,
      isSelf: data.isSelf || false
    };

    this.logger.info(`RJSSupport Healing: ${healingData.healerName} used ${healingData.item} on ${healingData.isSelf ? 'self' : healingData.patientName}`);

    this.app.emit('rjsSupportHealing', healingData);
  }

  processShooting(data) {
    if (data.type !== 'SHOOTING') return;

    const shootingData = {
      timestamp: data.timestamp,
      playerName: data.player_name,
      playerUuid: data.player_uid,
      playerId: data.player_id,
      playerPlatform: data.player_platform,
      playerFaction: data.player_faction,
      weapons: data.weapons, // e.g. "M21 SWS: 10"
      totalRounds: data.totalRounds
    };

    this.logger.info(`RJSSupport Shooting: ${shootingData.playerName} fired ${shootingData.totalRounds} rounds (${shootingData.weapons})`);

    this.app.emit('rjsSupportShooting', shootingData);
  }

  processXp(data) {
    if (data.type !== 'XP_EVENT') return;

    const xpData = {
      timestamp: data.timestamp,
      playerName: data.player_name,
      playerUuid: data.player_uid,
      playerId: data.player_id,
      playerFaction: data.player_faction,
      rewardType: data.rewardType, // ENEMY_KILL, BASE_SEIZED, FREE_ROAM_BUILDING_BUILT, VETERANCY, etc.
      rewardTypeRaw: data.rewardTypeRaw,
      xpAmount: data.xpAmount
    };

    this.logger.info(`RJSSupport XP: ${xpData.playerName} earned ${xpData.xpAmount} XP for ${xpData.rewardType}`);

    this.app.emit('rjsSupportXp', xpData);
  }

  processSupply(data) {
    if (data.type !== 'SUPPLY_DELIVERY') return;

    const supplyData = {
      timestamp: data.timestamp,
      playerName: data.player_name,
      playerUuid: data.player_uid,
      playerId: data.player_id,
      playerFaction: data.player_faction,
      position: data.position,
      estimatedAmount: data.estimatedAmount || 0,
      xpAwarded: data.xpAwarded || 0
    };

    this.logger.info(`RJSSupport Supply: ${supplyData.playerName} delivered ${supplyData.estimatedAmount} supplies (+${supplyData.xpAwarded} XP)`);

    this.app.emit('rjsSupportSupply', supplyData);
  }

  processGm(data) {
    // GM_ENTER or GM_EXIT events
    if (data.type !== 'GM_ENTER' && data.type !== 'GM_EXIT') return;

    const gmData = {
      timestamp: data.timestamp,
      eventType: data.type, // GM_ENTER or GM_EXIT
      playerName: data.playerName,
      playerUuid: data.playerUid,
      playerId: data.playerId,
      duration: data.duration || null // Only for GM_EXIT
    };

    this.logger.info(`RJSSupport GM: ${gmData.playerName} ${gmData.eventType}${gmData.duration ? ` (${gmData.duration}s)` : ''}`);

    this.app.emit('rjsSupportGm', gmData);
  }

  async unmount() {
    for (const interval of Object.values(this.watchers)) {
      clearInterval(interval);
    }
    this.logger.info('RJSSupportParser plugin unmounted');
  }
}

module.exports = RJSSupportParser;
