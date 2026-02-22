/**
 * APISync Plugin
 * Syncs all game statistics to ArmaBattles Laravel backend
 *
 * Endpoints used:
 * - /player-kills         (kills with vehicle info)
 * - /player-distance      (walking + vehicle distances)
 * - /player-grenades      (grenade throws)
 * - /player-shooting      (rounds fired)
 * - /player-healing       (bandages, morphine, etc.)
 * - /damage-events        (hit zones, damage amounts)
 * - /connections          (connect/disconnect)
 * - /base-events          (base capture/seized)
 * - /building-events      (building placements)
 * - /consciousness-events (knocked/unconscious)
 * - /group-events         (squad join/leave)
 * - /xp-events            (XP rewards)
 * - /supply-deliveries    (supply deliveries)
 * - /chat-events          (chat messages)
 * - /editor-actions       (GM actions)
 * - /gm-sessions          (GM enter/exit)
 * - /server-status        (server status updates)
 * - /anticheat-events     (RAVEN AC alerts/enforcement)
 * - /anticheat-stats      (RAVEN AC periodic statistics)
 * - /player-reports       (in-game player reports via #report command)
 */

class APISync {
  constructor(app, options) {
    this.app = app;
    this.options = options;
    this.logger = app.logger;
    this.apiClient = app.apiClient;

    this.interval = (options.interval || 5) * 60 * 1000;
    this.intervalTimer = null;

    // Buffers for batch sending (high-frequency events)
    this.damageBuffer = [];
    this.damageFlushInterval = null;
  }

  async mount() {
    if (!this.apiClient) {
      this.logger.warn('APISync: API client not enabled, plugin disabled');
      return;
    }

    this.logger.info('APISync plugin mounted');
    this.logger.info(`APISync: Using server_id: ${this.app.config.server.id}`);

    // === RJSSupport Events (primary source) ===
    if (this.options.syncKills) {
      this.app.on('rjsSupportKill', (data) => this.handleKill(data));
    }

    if (this.options.syncConnections) {
      this.app.on('rjsSupportConnection', (data) => this.handleConnection(data));
    }

    if (this.options.syncBases) {
      this.app.on('rjsSupportBase', (data) => this.handleBase(data));
    }

    if (this.options.syncBuilding) {
      this.app.on('rjsSupportBuilding', (data) => this.handleBuilding(data));
    }

    if (this.options.syncConsciousness) {
      this.app.on('rjsSupportConsciousness', (data) => this.handleConsciousness(data));
    }

    if (this.options.syncDistance) {
      this.app.on('rjsSupportDistance', (data) => this.handleDistance(data));
    }

    if (this.options.syncGrenades) {
      this.app.on('rjsSupportGrenade', (data) => this.handleGrenade(data));
    }

    if (this.options.syncGroups) {
      this.app.on('rjsSupportGroup', (data) => this.handleGroup(data));
    }

    if (this.options.syncHealing) {
      this.app.on('rjsSupportHealing', (data) => this.handleHealing(data));
    }

    if (this.options.syncShooting) {
      this.app.on('rjsSupportShooting', (data) => this.handleShooting(data));
    }

    if (this.options.syncXp) {
      this.app.on('rjsSupportXp', (data) => this.handleXp(data));
    }

    if (this.options.syncSupplies) {
      this.app.on('rjsSupportSupply', (data) => this.handleSupply(data));
    }

    // === RJS Logger Events (unique data) ===
    if (this.options.syncDamage) {
      this.app.on('rjsDamage', (data) => this.handleDamage(data));
      // Flush damage buffer every 10 seconds
      this.damageFlushInterval = setInterval(() => this.flushDamage(), 10000);
    }

    if (this.options.syncChat) {
      this.app.on('rjsChat', (data) => this.handleChat(data));
    }

    if (this.options.syncEditorActions) {
      this.app.on('rjsEditorAction', (data) => this.handleEditorAction(data));
    }

    if (this.options.syncGmSessions) {
      // Use RJSSupport gm.json (better data with player UUID)
      this.app.on('rjsSupportGm', (data) => this.handleGmSession(data));
    }

    if (this.options.syncServerStatus) {
      this.startStatusSync();
    }

    // === RAVEN Anti-Cheat Events ===
    if (this.options.syncAnticheat) {
      this.app.on('ravenAlert', (data) => this.handleRavenAlert(data));
      this.app.on('ravenStats', (data) => this.handleRavenStats(data));
    }

    this.startInterval();
  }

  // === Kill Events ===
  async handleKill(data) {
    try {
      this.logger.info(`APISync: Kill - ${data.killerName} killed ${data.victimIsAI ? 'AI' : data.victimName} with ${data.weapon}`);

      await this.apiClient.post('/player-kills', {
        server_id: this.app.config.server.id,
        // Killer info
        killer_name: data.killerName,
        killer_uuid: data.killerUuid,
        killer_faction: data.killerFaction,
        killer_platform: data.killerPlatform,
        killer_position: data.killerPosition,
        // Victim info
        victim_name: data.victimName,
        victim_uuid: data.victimUuid,
        victim_faction: data.victimFaction,
        victim_type: data.victimIsAI ? 'AI' : 'PLAYER',
        victim_platform: data.victimPlatform,
        victim_position: data.victimPosition,
        // Weapon info
        weapon_name: data.weapon,
        weapon_type: data.weaponType,
        damage_type: data.damageType,
        // Kill details
        kill_distance: data.distance,
        is_team_kill: data.isTeamkill || data.isFriendlyKill || false,
        is_headshot: false,
        is_roadkill: data.isRoadkill || false,
        event_type: data.eventType,
        timestamp: data.timestamp
      });
    } catch (error) {
      this.logger.error('APISync: Error sending kill:', error.message);
    }
  }

  // === Connection Events ===
  async handleConnection(data) {
    try {
      // Map event types to Laravel format
      let eventType = data.eventType;
      if (eventType === 'PLAYER_CONNECTED') eventType = 'CONNECT';
      if (eventType === 'PLAYER_DISCONNECTED') eventType = 'DISCONNECT';

      this.logger.info(`APISync: Connection - ${data.playerName} ${eventType}`);

      await this.apiClient.post('/connections', {
        server_id: this.app.config.server.id,
        event_type: eventType,
        player_name: data.playerName,
        player_uuid: data.playerUuid,
        player_id: data.playerId,
        player_platform: data.playerPlatform,
        player_faction: data.playerFaction,
        timestamp: data.timestamp
      });
    } catch (error) {
      this.logger.error('APISync: Error sending connection:', error.message);
    }
  }

  // === Base Events ===
  async handleBase(data) {
    try {
      this.logger.info(`APISync: Base - ${data.eventType} ${data.baseName}`);

      await this.apiClient.post('/base-events', {
        server_id: this.app.config.server.id,
        event_type: data.eventType,
        base_name: data.baseName,
        position: data.position,
        // Individual player (BASE_SEIZED)
        player_name: data.playerName,
        player_uuid: data.playerUuid,
        player_id: data.playerId,
        player_faction: data.playerFaction,
        xp_awarded: data.xpAwarded,
        // Team event (BASE_CAPTURE)
        capturing_faction: data.capturingFaction,
        previous_faction: data.previousFaction,
        player_count: data.playerCount,
        player_ids: data.playerIds,
        player_names: data.playerNames,
        timestamp: data.timestamp
      });
    } catch (error) {
      this.logger.error('APISync: Error sending base event:', error.message);
    }
  }

  // === Building Events ===
  async handleBuilding(data) {
    try {
      this.logger.info(`APISync: Building - ${data.playerName} placed ${data.compositionName}`);

      await this.apiClient.post('/building-events', {
        server_id: this.app.config.server.id,
        event_type: data.eventType,
        player_name: data.playerName,
        player_uuid: data.playerUuid,
        player_id: data.playerId,
        player_platform: data.playerPlatform,
        player_faction: data.playerFaction,
        composition_name: data.compositionName,
        composition_type: data.compositionType,
        prefab_id: data.prefabID,
        provider: data.provider,
        position: data.position,
        timestamp: data.timestamp
      });
    } catch (error) {
      this.logger.error('APISync: Error sending building event:', error.message);
    }
  }

  // === Consciousness Events ===
  async handleConsciousness(data) {
    try {
      this.logger.info(`APISync: Consciousness - ${data.playerName} ${data.state || data.eventType}`);

      await this.apiClient.post('/consciousness-events', {
        server_id: this.app.config.server.id,
        event_type: data.eventType,
        player_name: data.playerName,
        player_uuid: data.playerUuid,
        player_id: data.playerId,
        player_faction: data.playerFaction,
        state: data.state,
        position: data.position,
        // Knocker info
        knocker_name: data.knockerName,
        knocker_uuid: data.knockerUuid,
        knocker_id: data.knockerId,
        knocker_faction: data.knockerFaction,
        is_friendly_knock: data.isFriendlyKnock,
        is_self_knock: data.isSelfKnock,
        timestamp: data.timestamp
      });
    } catch (error) {
      this.logger.error('APISync: Error sending consciousness event:', error.message);
    }
  }

  // === Distance/Playtime Events ===
  async handleDistance(data) {
    try {
      this.logger.verbose(`APISync: Distance - ${data.playerName}: Walk ${data.walkingDistance.toFixed(0)}m`);

      await this.apiClient.post('/player-distance', {
        server_id: this.app.config.server.id,
        player_name: data.playerName,
        player_uuid: data.playerUuid,
        player_id: data.playerId,
        player_platform: data.playerPlatform,
        player_faction: data.playerFaction,
        walking_distance: data.walkingDistance,
        walking_time_seconds: data.walkingTimeSeconds,
        total_vehicle_distance: data.totalVehicleDistance,
        total_vehicle_time_seconds: data.totalVehicleTime,
        vehicles: data.vehicles,
        is_final_log: data.isFinalLog,
        timestamp: data.timestamp
      });
    } catch (error) {
      this.logger.error('APISync: Error sending distance:', error.message);
    }
  }

  // === Grenade Events ===
  async handleGrenade(data) {
    try {
      this.logger.info(`APISync: Grenade - ${data.playerName} threw ${data.grenadeType}`);

      await this.apiClient.post('/player-grenades', {
        server_id: this.app.config.server.id,
        player_name: data.playerName,
        player_uuid: data.playerUuid,
        player_id: data.playerId,
        player_platform: data.playerPlatform,
        player_faction: data.playerFaction,
        grenade_type: data.grenadeType,
        position: data.position,
        timestamp: data.timestamp
      });
    } catch (error) {
      this.logger.error('APISync: Error sending grenade:', error.message);
    }
  }

  // === Group Events ===
  async handleGroup(data) {
    try {
      this.logger.info(`APISync: Group - ${data.playerName} ${data.eventType} ${data.groupName}`);

      await this.apiClient.post('/group-events', {
        server_id: this.app.config.server.id,
        event_type: data.eventType,
        player_name: data.playerName,
        player_uuid: data.playerUuid,
        player_id: data.playerId,
        player_faction: data.playerFaction,
        group_name: data.groupName,
        timestamp: data.timestamp
      });
    } catch (error) {
      this.logger.error('APISync: Error sending group event:', error.message);
    }
  }

  // === Healing Events ===
  async handleHealing(data) {
    try {
      this.logger.info(`APISync: Healing - ${data.healerName} used ${data.item}`);

      await this.apiClient.post('/player-healing', {
        server_id: this.app.config.server.id,
        healer_name: data.healerName,
        healer_uuid: data.healerUuid,
        healer_id: data.healerId,
        healer_platform: data.healerPlatform,
        healer_faction: data.healerFaction,
        patient_name: data.patientName,
        patient_uuid: data.patientUuid,
        patient_id: data.patientId,
        patient_platform: data.patientPlatform,
        patient_faction: data.patientFaction,
        patient_is_ai: data.patientIsAI,
        action: data.action,
        item: data.item,
        is_self: data.isSelf,
        timestamp: data.timestamp
      });
    } catch (error) {
      this.logger.error('APISync: Error sending healing:', error.message);
    }
  }

  // === Shooting Events ===
  async handleShooting(data) {
    try {
      this.logger.verbose(`APISync: Shooting - ${data.playerName} fired ${data.totalRounds} rounds`);

      await this.apiClient.post('/player-shooting', {
        server_id: this.app.config.server.id,
        player_name: data.playerName,
        player_uuid: data.playerUuid,
        player_faction: data.playerFaction,
        weapons: data.weapons ? JSON.stringify(data.weapons) : null,
        total_rounds: data.totalRounds,
        timestamp: data.timestamp
      });
    } catch (error) {
      this.logger.error('APISync: Error sending shooting:', error.message);
    }
  }

  // === XP Events ===
  async handleXp(data) {
    try {
      this.logger.info(`APISync: XP - ${data.playerName} earned ${data.xpAmount} for ${data.rewardType}`);

      await this.apiClient.post('/xp-events', {
        server_id: this.app.config.server.id,
        player_name: data.playerName,
        player_uuid: data.playerUuid,
        player_id: data.playerId,
        player_faction: data.playerFaction,
        reward_type: data.rewardType,
        reward_type_raw: data.rewardTypeRaw,
        xp_amount: data.xpAmount,
        timestamp: data.timestamp
      });
    } catch (error) {
      this.logger.error('APISync: Error sending XP event:', error.message);
    }
  }

  // === Supply Delivery Events ===
  async handleSupply(data) {
    try {
      this.logger.info(`APISync: Supply - ${data.playerName} delivered ${data.estimatedAmount} supplies (+${data.xpAwarded} XP)`);

      await this.apiClient.post('/supply-deliveries', {
        server_id: this.app.config.server.id,
        player_name: data.playerName,
        player_uuid: data.playerUuid,
        player_id: data.playerId,
        player_faction: data.playerFaction,
        position: data.position,
        estimated_amount: data.estimatedAmount,
        xp_awarded: data.xpAwarded,
        timestamp: data.timestamp
      });
    } catch (error) {
      this.logger.error('APISync: Error sending supply delivery:', error.message);
    }
  }

  // === Damage Events (buffered due to high frequency) ===
  handleDamage(data) {
    // Only buffer player-involved damage (not AI vs AI)
    if (data.killerId > 0 || data.victimId > 0) {
      this.damageBuffer.push({
        server_id: this.app.config.server.id,
        damage_type: data.damageType,
        damage_amount: data.damageAmount,
        hit_zone_name: data.hitZoneName,
        killer_name: data.killerName,
        killer_uuid: data.killerUuid,
        killer_id: data.killerId,
        killer_faction: data.killerFaction,
        victim_name: data.victimName,
        victim_uuid: data.victimUuid,
        victim_id: data.victimId,
        victim_faction: data.victimFaction,
        weapon_name: data.weaponName,
        distance: data.distance,
        is_friendly_fire: data.isFriendlyFire,
        timestamp: data.timestamp
      });
    }
  }

  async flushDamage() {
    if (this.damageBuffer.length === 0) return;

    try {
      const events = [...this.damageBuffer];
      this.damageBuffer = [];

      await this.apiClient.post('/damage-events', { events });
      this.logger.verbose(`APISync: Sent ${events.length} damage events`);
    } catch (error) {
      this.logger.error('APISync: Error flushing damage events:', error.message);
    }
  }

  // === Chat Events ===
  async handleChat(data) {
    // Check for #report command
    if (this.options.syncReports !== false && data.message && data.message.startsWith('#report')) {
      await this.handlePlayerReport(data);
      return; // Don't send reports as regular chat
    }

    try {
      this.logger.info(`APISync: Chat - [${data.channel}] ${data.playerName}: ${data.message}`);

      await this.apiClient.post('/chat-events', {
        server_id: this.app.config.server.id,
        player_name: data.playerName,
        player_uuid: data.playerUuid,
        player_id: data.playerId,
        message: data.message,
        channel: data.channel,
        timestamp: data.timestamp
      });
    } catch (error) {
      this.logger.error('APISync: Error sending chat:', error.message);
    }
  }

  // === Player Report Events (via #report command in chat) ===
  async handlePlayerReport(data) {
    try {
      // Parse: "#report PlayerName reason here" or "#report PlayerName"
      const reportText = data.message.substring('#report'.length).trim();
      const spaceIndex = reportText.indexOf(' ');

      let targetName, reason;
      if (spaceIndex === -1) {
        targetName = reportText;
        reason = '';
      } else {
        targetName = reportText.substring(0, spaceIndex);
        reason = reportText.substring(spaceIndex + 1).trim();
      }

      if (!targetName) {
        this.logger.warn(`APISync: Empty #report from ${data.playerName}, ignoring`);
        return;
      }

      this.logger.info(`APISync: Report - ${data.playerName} reported ${targetName}: ${reason || '(no reason)'}`);

      await this.apiClient.post('/player-reports', {
        server_id: this.app.config.server.id,
        reporter_name: data.playerName,
        reporter_uuid: data.playerUuid,
        reporter_id: data.playerId,
        target_name: targetName,
        reason: reason,
        channel: data.channel,
        timestamp: data.timestamp
      });
    } catch (error) {
      this.logger.error('APISync: Error sending player report:', error.message);
    }
  }

  // === Editor Action Events ===
  async handleEditorAction(data) {
    try {
      this.logger.info(`APISync: Editor Action - ${data.playerName} performed ${data.action}`);

      await this.apiClient.post('/editor-actions', {
        server_id: this.app.config.server.id,
        player_name: data.playerName,
        player_uuid: data.playerUuid,
        player_id: data.playerId,
        action: data.action,
        hovered_entity_component_name: data.hoveredEntityComponentName,
        hovered_entity_component_owner_id: data.hoveredEntityComponentOwnerId,
        selected_entity_components_owners_ids: data.selectedEntityComponentsOwnersIds,
        selected_entity_components_names: data.selectedEntityComponentsNames,
        timestamp: data.timestamp
      });
    } catch (error) {
      this.logger.error('APISync: Error sending editor action:', error.message);
    }
  }

  // === GM Session Events ===
  async handleGmSession(data) {
    try {
      this.logger.info(`APISync: GM Session - ${data.playerName} ${data.eventType}`);

      await this.apiClient.post('/gm-sessions', {
        server_id: this.app.config.server.id,
        event_type: data.eventType,
        player_name: data.playerName,
        player_uuid: data.playerUuid,
        player_id: data.playerId,
        duration: data.duration,
        timestamp: data.timestamp
      });
    } catch (error) {
      this.logger.error('APISync: Error sending GM session:', error.message);
    }
  }

  // === RAVEN Anti-Cheat Alert Events ===
  async handleRavenAlert(data) {
    try {
      this.logger.info(`APISync: RavenAC Alert - ${data.eventType} ${data.playerName || 'system'}`);

      await this.apiClient.post('/anticheat-events', {
        server_id: this.app.config.server.id,
        event_type: data.eventType,
        player_name: data.playerName,
        player_id: data.playerId,
        is_admin: data.isAdmin,
        reason: data.reason || null,
        raw: data.raw || null,
        timestamp: data.timestamp
      });
    } catch (error) {
      this.logger.error('APISync: Error sending anticheat alert:', error.message);
    }
  }

  // === RAVEN Anti-Cheat Stats Events ===
  async handleRavenStats(data) {
    try {
      this.logger.verbose(`APISync: RavenAC Stats - online=${data.onlinePlayers} cheaters=${data.potentialCheaters}`);

      await this.apiClient.post('/anticheat-stats', {
        server_id: this.app.config.server.id,
        active_players: data.activePlayers,
        online_players: data.onlinePlayers,
        registered_players: data.registeredPlayers,
        potential_cheaters: data.potentialCheaters,
        banned_players: JSON.stringify(data.bannedPlayers),
        confirmed_cheaters: JSON.stringify(data.confirmedCheaters),
        potentials_list: JSON.stringify(data.potentialsList),
        top_movement: JSON.stringify(data.topMovement),
        top_collision: JSON.stringify(data.topCollision),
        timestamp: data.timestamp
      });
    } catch (error) {
      this.logger.error('APISync: Error sending anticheat stats:', error.message);
    }
  }

  // === Server Status ===
  async syncServerStatus() {
    try {
      // Get FPS and memory stats from ServerStatsMonitor
      const serverStatsMonitor = this.app.plugins.get('ServerStatsMonitor');
      const stats = serverStatsMonitor ? serverStatsMonitor.getLatestStats() : {};

      // Try to get server query data (players, map, etc.)
      const query = await this.app.serverQuery.query();

      // Use query data if available, fallback to stats from ServerStatsMonitor
      const players = query ? query.players : (stats.players || 0);

      // Build payload with FPS/memory data
      const payload = {
        server_id: this.app.config.server.id,
        players: players,
        fps: stats.fps || null,
        memory: stats.memory || null,
        timestamp: stats.lastUpdate || Date.now()
      };

      // Add optional query data if available
      if (query) {
        payload.server_name = query.name;
        payload.map = query.map;
        payload.max_players = query.maxPlayers;
        payload.ping = query.ping;
      }

      await this.apiClient.post('/server-status', payload);
      this.logger.verbose(`APISync: Server status synced - Players=${players}, FPS=${stats.fps}, Memory=${stats.memory}kB`);

    } catch (error) {
      this.logger.error('APISync: Error syncing server status:', error.message);
    }
  }

  startInterval() {
    this.intervalTimer = setInterval(() => {
      // Any periodic tasks
    }, this.interval);
  }

  startStatusSync() {
    setInterval(() => {
      this.syncServerStatus();
    }, 2 * 60 * 1000);
  }

  async unmount() {
    await this.flushDamage();

    if (this.intervalTimer) {
      clearInterval(this.intervalTimer);
    }
    if (this.damageFlushInterval) {
      clearInterval(this.damageFlushInterval);
    }

    this.logger.info('APISync plugin unmounted');
  }
}

module.exports = APISync;
