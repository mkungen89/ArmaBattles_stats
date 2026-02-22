/**
 * RavenACParser Plugin
 * Parses RAVEN ANTI-CHEAT log entries from the Arma Reforger console.log
 *
 * Log prefixes:
 * - [RVN AC]           System events (spawn, lifestate, enforcement, movement)
 * - [RVN AC AUDIT]     Audit trail with sequence/chain/score
 * - [RVN AC STATS]     Periodic server-wide AC statistics
 * - [RVN AC SCOREBOARD] Player scoreboard data
 *
 * Emitted events:
 * - ravenAlert         Enforcement actions, suspicious detections, bans
 * - ravenStats         Periodic AC statistics (active players, cheaters, bans)
 * - ravenAudit         Audit log entries with scoring
 * - ravenMovement      Movement analysis data (high frequency, verbose only)
 */

class RavenACParser {
  constructor(app, options) {
    this.app = app;
    this.options = options;
    this.logger = app.logger;
  }

  async mount() {
    this.logger.info('RavenACParser plugin mounted');

    this.app.on('logLine', (line) => {
      if (line.includes('[RVN AC')) {
        this.parseLine(line);
      }
    });
  }

  parseLine(line) {
    try {
      // Extract timestamp from log line (format: "15:54:58.862")
      const tsMatch = line.match(/^(\d{2}:\d{2}:\d{2}\.\d+)/);
      const logTime = tsMatch ? tsMatch[1] : null;
      const timestamp = new Date().toISOString();

      // Extract the SCRIPT content after the prefix
      const scriptMatch = line.match(/SCRIPT\s*(?:\(.\))?\s*:\s*(.+)$/);
      if (!scriptMatch) return;
      const content = scriptMatch[1].trim();

      if (content.startsWith('[RVN AC STATS]')) {
        this.parseStats(content, timestamp);
      } else if (content.startsWith('[RVN AC AUDIT]')) {
        this.parseAudit(content, timestamp);
      } else if (content.startsWith('[RVN AC SCOREBOARD]')) {
        this.parseScoreboard(content, timestamp);
      } else if (content.startsWith('[RVN AC]')) {
        this.parseEvent(content, timestamp);
      }
    } catch (error) {
      this.logger.error('RavenACParser: Error parsing line:', error.message);
    }
  }

  /**
   * Parse [RVN AC STATS] lines
   * Format: [RVN AC STATS] active=1 online=1 registered=0 potentialCheaters=0 | banned={...} | confirmed={...} | potentials={...} | topMove={...} | topColl={...}
   */
  parseStats(content, timestamp) {
    const stripped = content.replace('[RVN AC STATS]', '').trim();

    // Parse key=value pairs from first section (before pipes)
    const sections = stripped.split(' | ');
    const counters = this.parseSimpleKeyValues(sections[0] || '');

    // Parse named lists from pipe-separated sections
    const lists = {};
    for (let i = 1; i < sections.length; i++) {
      const listMatch = sections[i].match(/^(\w+)=\{(.+?)\}$/);
      if (listMatch) {
        const value = listMatch[2].trim();
        lists[listMatch[1]] = value === '(none)' ? [] : value.split(',').map(s => s.trim());
      }
    }

    const statsData = {
      timestamp,
      activePlayers: parseInt(counters.active) || 0,
      onlinePlayers: parseInt(counters.online) || 0,
      registeredPlayers: parseInt(counters.registered) || 0,
      potentialCheaters: parseInt(counters.potentialCheaters) || 0,
      bannedPlayers: lists.banned || [],
      confirmedCheaters: lists.confirmed || [],
      potentialsList: lists.potentials || [],
      topMovement: lists.topMove || [],
      topCollision: lists.topColl || []
    };

    this.logger.verbose(`RavenAC Stats: online=${statsData.onlinePlayers} potential_cheaters=${statsData.potentialCheaters}`);

    // Emit alert if there are potential cheaters or bans
    if (statsData.potentialCheaters > 0 || statsData.bannedPlayers.length > 0) {
      this.logger.warn(`RavenAC: ${statsData.potentialCheaters} potential cheaters, ${statsData.bannedPlayers.length} banned`);
    }

    this.app.emit('ravenStats', statsData);
  }

  /**
   * Parse [RVN AC AUDIT] lines
   * Format: [RVN AC AUDIT] seq=1 chain=-817257116 AuditSaltInit pid=0 score=0 salt=37230373
   */
  parseAudit(content, timestamp) {
    const stripped = content.replace('[RVN AC AUDIT]', '').trim();
    const kv = this.parseSimpleKeyValues(stripped);

    // Extract the action text (non key=value part)
    const actionMatch = stripped.match(/chain=\S+\s+(.+?)(?:\s+pid=|$)/);
    const action = actionMatch ? actionMatch[1].trim() : stripped;

    const auditData = {
      timestamp,
      sequence: parseInt(kv.seq) || 0,
      chain: kv.chain || null,
      action,
      playerId: parseInt(kv.pid) || 0,
      score: parseFloat(kv.score) || 0,
      salt: kv.salt || null
    };

    this.logger.verbose(`RavenAC Audit: seq=${auditData.sequence} action=${auditData.action} score=${auditData.score}`);
    this.app.emit('ravenAudit', auditData);
  }

  /**
   * Parse [RVN AC SCOREBOARD] lines
   */
  parseScoreboard(content, timestamp) {
    const stripped = content.replace('[RVN AC SCOREBOARD]', '').trim();

    if (stripped === '(none)') return;

    this.logger.verbose(`RavenAC Scoreboard: ${stripped}`);
    this.app.emit('ravenScoreboard', { timestamp, raw: stripped });
  }

  /**
   * Parse [RVN AC] system events
   * Types:
   *  - Movement pid=1 (Name) approxSpeed=0
   *  - Enforcement skipped (reason) pid=1 (Name)
   *  - LifeState set pid=1 (Name) state=0
   *  - Spawn grace started for pid=1 (Name)
   *  - Hook: gained pawn -> spawn grace pid=1 (Name)
   *  - System Activated
   *  - OnInit: MovementSampleInterval = 0.5
   */
  parseEvent(content, timestamp) {
    const stripped = content.replace('[RVN AC]', '').trim();

    // Extract common fields: pid and player name
    const playerMatch = stripped.match(/pid=(\d+)\s*\(([^)]+)\)/);
    const playerId = playerMatch ? parseInt(playerMatch[1]) : 0;
    const playerName = playerMatch ? playerMatch[2] : null;
    const isAdmin = stripped.includes('[ADMIN]');

    // Movement events (high frequency - only emit if tracking enabled)
    if (stripped.startsWith('Movement ') && !stripped.includes('window')) {
      if (this.options.trackMovement) {
        const speedMatch = stripped.match(/approxSpeed=([\d.]+)/);
        const speed = speedMatch ? parseFloat(speedMatch[1]) : 0;

        this.app.emit('ravenMovement', {
          timestamp,
          playerId,
          playerName,
          isAdmin,
          approxSpeed: speed
        });
      }
      return;
    }

    // Skip noisy init/lifecycle events
    if (stripped.startsWith('System Activated') ||
        stripped.startsWith('OnInit:') ||
        stripped.startsWith('Movement window') ||
        stripped.startsWith('Hook:')) {
      return;
    }

    // Determine event type
    let eventType = 'UNKNOWN';
    let details = {};

    if (stripped.startsWith('Enforcement skipped')) {
      eventType = 'ENFORCEMENT_SKIPPED';
      const reasonMatch = stripped.match(/\(([^)]+)\)/);
      details.reason = reasonMatch ? reasonMatch[1] : 'unknown';
    } else if (stripped.match(/Enforcement|KICK|BAN|VIOLATION|CHEAT/i)) {
      eventType = 'ENFORCEMENT_ACTION';
      details.raw = stripped;
      // This is important - log at higher level
      this.logger.warn(`RavenAC ENFORCEMENT: ${stripped}`);
    } else if (stripped.startsWith('LifeState set')) {
      eventType = 'LIFESTATE';
      const stateMatch = stripped.match(/state=(\d+)/);
      details.state = stateMatch ? parseInt(stateMatch[1]) : null;
    } else if (stripped.startsWith('Spawn grace')) {
      eventType = 'SPAWN_GRACE';
    } else {
      // Catch-all for unrecognized events
      eventType = 'OTHER';
      details.raw = stripped;
    }

    const eventData = {
      timestamp,
      eventType,
      playerId,
      playerName,
      isAdmin,
      ...details
    };

    // Only emit alerts for significant events (not routine skips/lifecycle)
    if (eventType === 'ENFORCEMENT_ACTION') {
      this.app.emit('ravenAlert', eventData);
    } else if (eventType !== 'ENFORCEMENT_SKIPPED' && eventType !== 'LIFESTATE' && eventType !== 'SPAWN_GRACE') {
      // Emit unknown/new event types as alerts so we don't miss anything
      this.logger.info(`RavenAC Event: ${eventType} - ${stripped}`);
      this.app.emit('ravenAlert', eventData);
    }
  }

  /**
   * Parse simple key=value pairs from a string
   */
  parseSimpleKeyValues(str) {
    const result = {};
    const matches = str.matchAll(/(\w+)=([\w.\-+]+)/g);
    for (const match of matches) {
      result[match[1]] = match[2];
    }
    return result;
  }

  async unmount() {
    this.logger.info('RavenACParser plugin unmounted');
  }
}

module.exports = RavenACParser;
