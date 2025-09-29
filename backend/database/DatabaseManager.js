/**
 * PostgreSQL Database Manager
 * Based on CitrineOS Core architecture
 */

import pg from 'pg';
import { EventEmitter } from 'events';

const { Pool } = pg;

export class DatabaseManager extends EventEmitter {
  constructor(config = {}) {
    super();
    
    this.config = {
      host: process.env.DB_HOST || 'localhost',
      port: process.env.DB_PORT || 5432,
      database: process.env.DB_NAME || 'voltpilot',
      user: process.env.DB_USER || 'postgres',
      password: process.env.DB_PASSWORD || 'password',
      max: 20,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 2000,
      ...config
    };
    
    this.pool = null;
    this.isConnected = false;
    this.retryCount = 0;
    this.maxRetries = 5;
  }

  async connect() {
    try {
      this.pool = new Pool(this.config);
      
      // Test connection
      const client = await this.pool.connect();
      await client.query('SELECT NOW()');
      client.release();
      
      this.isConnected = true;
      this.retryCount = 0;
      
      console.log('✅ Database connected successfully');
      this.emit('connected');
      
      // Set up error handling
      this.pool.on('error', (err) => {
        console.error('❌ Database pool error:', err);
        this.isConnected = false;
        this.emit('error', err);
        this.handleReconnection();
      });
      
    } catch (error) {
      console.error('❌ Database connection failed:', error.message);
      this.isConnected = false;
      this.emit('error', error);
      this.handleReconnection();
    }
  }

  async handleReconnection() {
    if (this.retryCount < this.maxRetries) {
      this.retryCount++;
      const delay = Math.min(1000 * Math.pow(2, this.retryCount), 30000);
      
      console.log(`🔄 Retrying database connection in ${delay}ms (attempt ${this.retryCount}/${this.maxRetries})`);
      
      setTimeout(() => {
        this.connect();
      }, delay);
    } else {
      console.error('❌ Max database reconnection attempts reached');
      this.emit('maxRetriesReached');
    }
  }

  async query(text, params = []) {
    if (!this.isConnected || !this.pool) {
      throw new Error('Database not connected');
    }
    
    try {
      const start = Date.now();
      const result = await this.pool.query(text, params);
      const duration = Date.now() - start;
      
      if (duration > 1000) {
        console.warn(`⚠️ Slow query (${duration}ms):`, text.substring(0, 100));
      }
      
      return result;
    } catch (error) {
      console.error('❌ Database query error:', error.message);
      console.error('Query:', text);
      console.error('Params:', params);
      throw error;
    }
  }

  async transaction(callback) {
    const client = await this.pool.connect();
    
    try {
      await client.query('BEGIN');
      const result = await callback(client);
      await client.query('COMMIT');
      return result;
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  // Charger operations
  async createCharger(chargerData) {
    const { id, vendor, model, serialNumber, firmwareVersion, status = 'Unavailable', errorCode = 'NoError' } = chargerData;
    
    const query = `
      INSERT INTO chargers (id, vendor, model, serial_number, firmware_version, status, error_code)
      VALUES ($1, $2, $3, $4, $5, $6, $7)
      ON CONFLICT (id) DO UPDATE SET
        vendor = EXCLUDED.vendor,
        model = EXCLUDED.model,
        serial_number = EXCLUDED.serial_number,
        firmware_version = EXCLUDED.firmware_version,
        status = EXCLUDED.status,
        error_code = EXCLUDED.error_code,
        updated_at = CURRENT_TIMESTAMP
      RETURNING *
    `;
    
    const result = await this.query(query, [id, vendor, model, serialNumber, firmwareVersion, status, errorCode]);
    return result.rows[0];
  }

  async updateChargerStatus(chargerId, status, errorCode = 'NoError') {
    const query = `
      UPDATE chargers 
      SET status = $2, error_code = $3, last_heartbeat = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP
      WHERE id = $1
      RETURNING *
    `;
    
    const result = await this.query(query, [chargerId, status, errorCode]);
    return result.rows[0];
  }

  async getCharger(chargerId) {
    const query = 'SELECT * FROM chargers WHERE id = $1';
    const result = await this.query(query, [chargerId]);
    return result.rows[0];
  }

  async getAllChargers() {
    const query = 'SELECT * FROM chargers ORDER BY created_at DESC';
    const result = await this.query(query);
    return result.rows;
  }

  // Connector operations
  async createConnector(connectorData) {
    const { chargerId, connectorNumber, status = 'Unavailable', errorCode = 'NoError' } = connectorData;
    
    const query = `
      INSERT INTO connectors (charger_id, connector_number, status, error_code)
      VALUES ($1, $2, $3, $4)
      ON CONFLICT (charger_id, connector_number) DO UPDATE SET
        status = EXCLUDED.status,
        error_code = EXCLUDED.error_code,
        updated_at = CURRENT_TIMESTAMP
      RETURNING *
    `;
    
    const result = await this.query(query, [chargerId, connectorNumber, status, errorCode]);
    return result.rows[0];
  }

  async updateConnectorStatus(chargerId, connectorNumber, status, errorCode = 'NoError') {
    const query = `
      UPDATE connectors 
      SET status = $3, error_code = $4, last_status_update = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP
      WHERE charger_id = $1 AND connector_number = $2
      RETURNING *
    `;
    
    const result = await this.query(query, [chargerId, connectorNumber, status, errorCode]);
    return result.rows[0];
  }

  // Transaction operations
  async createTransaction(transactionData) {
    const { 
      chargerId, 
      connectorId, 
      transactionId, 
      idTag, 
      startTime, 
      meterStart = 0, 
      power = 0 
    } = transactionData;
    
    const query = `
      INSERT INTO transactions (charger_id, connector_id, transaction_id, id_tag, start_time, meter_start, power, status)
      VALUES ($1, $2, $3, $4, $5, $6, $7, 'Active')
      RETURNING *
    `;
    
    const result = await this.query(query, [chargerId, connectorId, transactionId, idTag, startTime, meterStart, power]);
    return result.rows[0];
  }

  async updateTransaction(transactionId, updateData) {
    const { endTime, meterStop, currentMeterValue, power, status, reason } = updateData;
    
    const query = `
      UPDATE transactions 
      SET end_time = $2, meter_stop = $3, current_meter_value = $4, power = $5, status = $6, reason = $7, updated_at = CURRENT_TIMESTAMP
      WHERE transaction_id = $1
      RETURNING *
    `;
    
    const result = await this.query(query, [transactionId, endTime, meterStop, currentMeterValue, power, status, reason]);
    return result.rows[0];
  }

  async getActiveTransactions() {
    const query = `
      SELECT t.*, c.id as charger_id, c.vendor, c.model, conn.connector_number
      FROM transactions t
      JOIN chargers c ON t.charger_id = c.id
      JOIN connectors conn ON t.connector_id = conn.id
      WHERE t.status = 'Active'
      ORDER BY t.start_time DESC
    `;
    
    const result = await this.query(query);
    return result.rows;
  }

  // Meter values operations
  async insertMeterValue(meterValueData) {
    const { 
      transactionId, 
      connectorId, 
      timestamp, 
      measurand, 
      value, 
      unit, 
      phase, 
      location, 
      context 
    } = meterValueData;
    
    const query = `
      INSERT INTO meter_values (transaction_id, connector_id, timestamp, measurand, value, unit, phase, location, context)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
      RETURNING *
    `;
    
    const result = await this.query(query, [transactionId, connectorId, timestamp, measurand, value, unit, phase, location, context]);
    return result.rows[0];
  }

  // OCPP messages logging
  async logOCPPMessage(messageData) {
    const { 
      chargerId, 
      messageType, 
      messageId, 
      action, 
      payload, 
      direction, 
      status = 'Success', 
      errorCode, 
      errorDescription 
    } = messageData;
    
    const query = `
      INSERT INTO ocpp_messages (charger_id, message_type, message_id, action, payload, direction, status, error_code, error_description)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
      RETURNING *
    `;
    
    const result = await this.query(query, [chargerId, messageType, messageId, action, JSON.stringify(payload), direction, status, errorCode, errorDescription]);
    return result.rows[0];
  }

  // Dashboard data
  async getDashboardSummary() {
    const query = `
      SELECT 
        (SELECT COUNT(*) FROM chargers WHERE status = 'Available') as available_chargers,
        (SELECT COUNT(*) FROM transactions WHERE status = 'Active') as active_transactions,
        (SELECT COALESCE(SUM(power), 0) FROM transactions WHERE status = 'Active') as total_power,
        (SELECT COUNT(*) FROM connectors WHERE status = 'Available') as available_connectors,
        (SELECT COUNT(*) FROM connectors) as total_connectors
    `;
    
    const result = await this.query(query);
    return result.rows[0];
  }

  // Sites operations
  async getSites() {
    const query = `
      SELECT s.*, 
        COUNT(sc.connector_id) as connector_count,
        COUNT(CASE WHEN c.status = 'Available' THEN 1 END) as available_connectors,
        COALESCE(SUM(CASE WHEN t.status = 'Active' THEN t.power ELSE 0 END), 0) as current_power
      FROM sites s
      LEFT JOIN site_connectors sc ON s.id = sc.site_id
      LEFT JOIN connectors c ON sc.connector_id = c.id
      LEFT JOIN transactions t ON c.id = t.connector_id AND t.status = 'Active'
      GROUP BY s.id
      ORDER BY s.name
    `;
    
    const result = await this.query(query);
    return result.rows;
  }

  async close() {
    if (this.pool) {
      await this.pool.end();
      this.isConnected = false;
      console.log('🔌 Database connection closed');
    }
  }
}

export default DatabaseManager;

