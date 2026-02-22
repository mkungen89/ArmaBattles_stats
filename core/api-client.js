/**
 * API Client Module
 * Handles communication with the ArmaBattles Laravel backend
 */

const axios = require('axios');

class APIClient {
  constructor(config, logger) {
    this.config = config;
    this.logger = logger;
    this.baseUrl = config.baseUrl;
    
    // Create axios instance with default config
    this.client = axios.create({
      baseURL: this.baseUrl,
      timeout: 10000,
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${config.apiKey}`,
        'X-Client': 'ArmaBattles-Stats-Collector'
      }
    });

    // Add request/response interceptors for logging
    this.client.interceptors.request.use(
      (config) => {
        this.logger.verbose(`API Request: ${config.method.toUpperCase()} ${config.url}`);
        return config;
      },
      (error) => {
        this.logger.error('API Request Error:', error.message);
        return Promise.reject(error);
      }
    );

    this.client.interceptors.response.use(
      (response) => {
        this.logger.verbose(`API Response: ${response.status} from ${response.config.url}`);
        return response;
      },
      (error) => {
        if (error.response) {
          this.logger.error(`API Error: ${error.response.status} - ${error.response.statusText}`);
          this.logger.error('Error details:', JSON.stringify(error.response.data));
        } else {
          this.logger.error('API Error:', error.message);
        }
        return Promise.reject(error);
      }
    );
  }

  async sendPlayerStats(playerId, stats) {
    try {
      const endpoint = this.config.endpoints.playerStats;
      const response = await this.client.post(endpoint, {
        player_id: playerId,
        ...stats
      });
      return response.data;
    } catch (error) {
      this.logger.error('Failed to send player stats:', error.message);
      throw error;
    }
  }

  async sendKillEvent(killData) {
    try {
      const endpoint = this.config.endpoints.kills;
      const response = await this.client.post(endpoint, killData);
      return response.data;
    } catch (error) {
      this.logger.error('Failed to send kill event:', error.message);
      throw error;
    }
  }

  async sendDeathEvent(deathData) {
    try {
      const endpoint = this.config.endpoints.deaths;
      const response = await this.client.post(endpoint, deathData);
      return response.data;
    } catch (error) {
      this.logger.error('Failed to send death event:', error.message);
      throw error;
    }
  }

  async sendBaseCaptured(captureData) {
    try {
      const endpoint = this.config.endpoints.basesCaptures;
      const response = await this.client.post(endpoint, captureData);
      return response.data;
    } catch (error) {
      this.logger.error('Failed to send base capture:', error.message);
      throw error;
    }
  }

  async sendServerStatus(statusData) {
    try {
      const endpoint = this.config.endpoints.serverStatus;
      const response = await this.client.post(endpoint, statusData);
      return response.data;
    } catch (error) {
      this.logger.error('Failed to send server status:', error.message);
      throw error;
    }
  }

  async batchSend(endpoint, dataArray) {
    try {
      const response = await this.client.post(`${endpoint}/batch`, {
        data: dataArray
      });
      return response.data;
    } catch (error) {
      this.logger.error(`Failed to send batch to ${endpoint}:`, error.message);
      throw error;
    }
  }

  async get(endpoint, params = {}) {
    try {
      const response = await this.client.get(endpoint, { params });
      return response.data;
    } catch (error) {
      this.logger.error(`Failed to GET ${endpoint}:`, error.message);
      throw error;
    }
  }

  async post(endpoint, data) {
    try {
      const response = await this.client.post(endpoint, data);
      return response.data;
    } catch (error) {
      this.logger.error(`Failed to POST ${endpoint}:`, error.message);
      throw error;
    }
  }
}

module.exports = APIClient;
