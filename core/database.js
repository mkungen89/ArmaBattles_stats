/**
 * Database Module
 * Supports both MySQL and PostgreSQL
 */

class Database {
  constructor(config, logger) {
    this.config = config;
    this.logger = logger;
    this.connection = null;
    this.type = config.dialect || 'mysql'; // 'mysql' or 'postgresql'
    this.paramCounter = 0;
  }

  async connect() {
    try {
      if (this.type === 'postgresql' || this.type === 'postgres') {
        // PostgreSQL
        const { Pool } = require('pg');
        this.connection = new Pool({
          host: this.config.host,
          port: this.config.port || 5432,
          user: this.config.username,
          password: this.config.password,
          database: this.config.database,
          max: 20,
          idleTimeoutMillis: 30000,
          connectionTimeoutMillis: 2000,
        });

        // Test connection
        await this.connection.query('SELECT NOW()');
        this.logger.verbose('PostgreSQL connection established');
        
      } else {
        // MySQL
        const mysql = require('mysql2/promise');
        this.connection = await mysql.createConnection({
          host: this.config.host,
          port: this.config.port || 3306,
          user: this.config.username,
          password: this.config.password,
          database: this.config.database
        });

        // Test connection
        await this.connection.ping();
        this.logger.verbose('MySQL connection established');
      }
      
      return true;
    } catch (error) {
      this.logger.error('Database connection failed:', error.message);
      throw error;
    }
  }

  // Convert MySQL ? placeholders to PostgreSQL $1, $2, etc.
  convertPlaceholders(sql, params) {
    if (this.type === 'postgresql' || this.type === 'postgres') {
      let counter = 1;
      const convertedSql = sql.replace(/\?/g, () => `$${counter++}`);
      return { sql: convertedSql, params };
    }
    return { sql, params };
  }

  async query(sql, params = []) {
    try {
      const { sql: convertedSql, params: convertedParams } = this.convertPlaceholders(sql, params);
      
      if (this.type === 'postgresql' || this.type === 'postgres') {
        const result = await this.connection.query(convertedSql, convertedParams);
        return result.rows;
      } else {
        const [rows] = await this.connection.execute(convertedSql, convertedParams);
        return rows;
      }
    } catch (error) {
      this.logger.error('Database query failed:', error.message);
      this.logger.verbose('SQL:', sql);
      this.logger.verbose('Params:', params);
      throw error;
    }
  }

  async insert(table, data) {
    const keys = Object.keys(data);
    const values = Object.values(data);
    const placeholders = keys.map(() => '?').join(', ');
    
    let sql = `INSERT INTO ${table} (${keys.join(', ')}) VALUES (${placeholders})`;
    
    // PostgreSQL needs RETURNING id
    if (this.type === 'postgresql' || this.type === 'postgres') {
      sql += ' RETURNING id';
    }
    
    try {
      const result = await this.query(sql, values);
      
      if (this.type === 'postgresql' || this.type === 'postgres') {
        return result[0]?.id;
      } else {
        return result.insertId;
      }
    } catch (error) {
      this.logger.error(`Failed to insert into ${table}:`, error.message);
      throw error;
    }
  }

  async update(table, data, where) {
    const setClause = Object.keys(data)
      .map(key => `${key} = ?`)
      .join(', ');
    
    const whereClause = Object.keys(where)
      .map(key => `${key} = ?`)
      .join(' AND ');
    
    const sql = `UPDATE ${table} SET ${setClause} WHERE ${whereClause}`;
    const params = [...Object.values(data), ...Object.values(where)];
    
    try {
      const result = await this.query(sql, params);
      
      if (this.type === 'postgresql' || this.type === 'postgres') {
        return result.rowCount || 0;
      } else {
        return result.affectedRows || 0;
      }
    } catch (error) {
      this.logger.error(`Failed to update ${table}:`, error.message);
      throw error;
    }
  }

  async upsert(table, data, uniqueKeys) {
    const keys = Object.keys(data);
    const values = Object.values(data);
    const placeholders = keys.map(() => '?').join(', ');
    
    let sql;
    
    if (this.type === 'postgresql' || this.type === 'postgres') {
      // PostgreSQL: ON CONFLICT ... DO UPDATE
      const updateClause = keys
        .filter(key => !uniqueKeys.includes(key))
        .map(key => `${key} = EXCLUDED.${key}`)
        .join(', ');
      
      const conflictKeys = uniqueKeys.join(', ');
      
      sql = `
        INSERT INTO ${table} (${keys.join(', ')}) 
        VALUES (${placeholders})
        ON CONFLICT (${conflictKeys}) 
        DO UPDATE SET ${updateClause}
      `;
    } else {
      // MySQL: ON DUPLICATE KEY UPDATE
      const updateClause = keys
        .filter(key => !uniqueKeys.includes(key))
        .map(key => `${key} = VALUES(${key})`)
        .join(', ');
      
      sql = `
        INSERT INTO ${table} (${keys.join(', ')}) 
        VALUES (${placeholders})
        ON DUPLICATE KEY UPDATE ${updateClause}
      `;
    }
    
    try {
      const result = await this.query(sql, values);
      return result;
    } catch (error) {
      this.logger.error(`Failed to upsert into ${table}:`, error.message);
      throw error;
    }
  }

  async select(table, where = {}, columns = '*') {
    const whereClause = Object.keys(where).length > 0
      ? 'WHERE ' + Object.keys(where).map(key => `${key} = ?`).join(' AND ')
      : '';
    
    const sql = `SELECT ${columns} FROM ${table} ${whereClause}`;
    const params = Object.values(where);
    
    try {
      return await this.query(sql, params);
    } catch (error) {
      this.logger.error(`Failed to select from ${table}:`, error.message);
      throw error;
    }
  }

  async disconnect() {
    if (this.connection) {
      if (this.type === 'postgresql' || this.type === 'postgres') {
        await this.connection.end();
      } else {
        await this.connection.end();
      }
      this.logger.verbose('Database connection closed');
    }
  }
}

module.exports = Database;
