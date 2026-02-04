/**
 * Server Query Module
 * Queries the Arma Reforger server for status information
 */

const Gamedig = require('gamedig');

class ServerQuery {
  constructor(host, port, logger) {
    this.host = host;
    this.port = port;
    this.logger = logger;
    this.lastQuery = null;
  }

  async query() {
    try {
      const state = await Gamedig.query({
        type: 'armar',
        host: this.host,
        port: this.port
      });

      this.lastQuery = {
        name: state.name,
        map: state.map,
        players: state.players.length,
        maxPlayers: state.maxplayers,
        ping: state.ping,
        playersList: state.players,
        timestamp: Date.now()
      };

      this.logger.verbose('Server query successful:', {
        players: this.lastQuery.players,
        maxPlayers: this.lastQuery.maxPlayers
      });

      return this.lastQuery;
      
    } catch (error) {
      this.logger.error('Server query failed:', error.message);
      return null;
    }
  }

  getLastQuery() {
    return this.lastQuery;
  }

  async getPlayerCount() {
    const query = await this.query();
    return query ? query.players : 0;
  }

  async getPlayers() {
    const query = await this.query();
    return query ? query.playersList : [];
  }
}

module.exports = ServerQuery;
