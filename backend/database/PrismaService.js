/**
 * Prisma Database Service
 * 
 * Centralized database client with connection pooling,
 * error handling, and lifecycle management.
 */

import { PrismaClient } from '@prisma/client';
import logger from '../utils/logger.js';

class PrismaService {
  constructor() {
    this.prisma = new PrismaClient({
      log: [
        { level: 'query', emit: 'event' },
        { level: 'error', emit: 'event' },
        { level: 'warn', emit: 'event' },
      ],
    });

    // Log queries in development
    if (process.env.NODE_ENV === 'development' && process.env.SQL_LOGGING === 'true') {
      this.prisma.$on('query', (e) => {
        logger.debug('Query:', {
          query: e.query,
          params: e.params,
          duration: `${e.duration}ms`,
        });
      });
    }

    // Log errors
    this.prisma.$on('error', (e) => {
      logger.error('Database error:', {
        message: e.message,
        target: e.target,
      });
    });

    // Log warnings
    this.prisma.$on('warn', (e) => {
      logger.warn('Database warning:', {
        message: e.message,
      });
    });
  }

  /**
   * Connect to database
   */
  async connect() {
    try {
      await this.prisma.$connect();
      logger.info('✅ Prisma database connected');
      return true;
    } catch (error) {
      logger.error('❌ Prisma connection failed:', error.message);
      throw error;
    }
  }

  /**
   * Disconnect from database
   */
  async disconnect() {
    try {
      await this.prisma.$disconnect();
      logger.info('Prisma database disconnected');
    } catch (error) {
      logger.error('Error disconnecting Prisma:', error.message);
    }
  }

  /**
   * Check database health
   */
  async healthCheck() {
    try {
      await this.prisma.$queryRaw`SELECT 1`;
      return true;
    } catch (error) {
      logger.error('Database health check failed:', error.message);
      return false;
    }
  }

  /**
   * Execute raw SQL query (for migration or complex queries)
   */
  async executeRaw(query, params = []) {
    try {
      return await this.prisma.$executeRawUnsafe(query, ...params);
    } catch (error) {
      logger.error('Raw query error:', { query, error: error.message });
      throw error;
    }
  }

  /**
   * Query raw SQL (for SELECT queries)
   */
  async queryRaw(query, params = []) {
    try {
      return await this.prisma.$queryRawUnsafe(query, ...params);
    } catch (error) {
      logger.error('Raw query error:', { query, error: error.message });
      throw error;
    }
  }

  /**
   * Transaction wrapper
   */
  async transaction(fn) {
    try {
      return await this.prisma.$transaction(fn);
    } catch (error) {
      logger.error('Transaction error:', error.message);
      throw error;
    }
  }

  // ============================================
  // Convenience Methods for Common Operations
  // ============================================

  /**
   * Get charger by ID with relations
   */
  async getChargerById(id, includeRelations = false) {
    const include = includeRelations ? {
      connectors: true,
      transactions: {
        where: { status: 'Active' },
        orderBy: { startTime: 'desc' },
        take: 5,
      },
      configurationKeys: true,
    } : undefined;

    return this.prisma.charger.findUnique({
      where: { id },
      include,
    });
  }

  /**
   * Get all active transactions
   */
  async getActiveTransactions() {
    return this.prisma.transaction.findMany({
      where: { status: 'Active' },
      include: {
        charger: true,
        meterValues: {
          orderBy: { timestamp: 'desc' },
          take: 1,
        },
      },
    });
  }

  /**
   * Get sessions with pagination
   */
  async getSessions(page = 1, limit = 50, filters = {}) {
    const skip = (page - 1) * limit;
    
    const where = {};
    if (filters.chargerId) where.chargerId = filters.chargerId;
    if (filters.userId) where.userId = filters.userId;
    if (filters.startDate) where.startTime = { gte: new Date(filters.startDate) };
    if (filters.endDate) where.endTime = { lte: new Date(filters.endDate) };

    const [sessions, total] = await Promise.all([
      this.prisma.session.findMany({
        where,
        skip,
        take: limit,
        orderBy: { startTime: 'desc' },
        include: {
          charger: true,
          connector: true,
        },
      }),
      this.prisma.session.count({ where }),
    ]);

    return {
      sessions,
      total,
      page,
      totalPages: Math.ceil(total / limit),
    };
  }

  /**
   * Get site with all connectors
   */
  async getSiteWithConnectors(siteName = 'OCPP Charging Site') {
    return this.prisma.site.findFirst({
      where: { name: siteName },
      include: {
        siteConnectors: {
          include: {
            charger: true,
            connector: true,
          },
        },
      },
    });
  }

  /**
   * Update site information
   */
  async upsertSite(siteName, data) {
    return this.prisma.site.upsert({
      where: { 
        id: (await this.prisma.site.findFirst({ where: { name: siteName } }))?.id || '00000000-0000-0000-0000-000000000000'
      },
      update: data,
      create: {
        name: siteName,
        ...data,
      },
    });
  }

  /**
   * Log OCPP message
   */
  async logOcppMessage(data) {
    return this.prisma.ocppMessage.create({
      data: {
        ...data,
        payload: data.payload || {},
      },
    });
  }

  /**
   * Get charger statistics
   */
  async getChargerStatistics(chargerId, days = 30) {
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - days);

    const [totalSessions, totalEnergy, averageSessionTime] = await Promise.all([
      this.prisma.session.count({
        where: {
          chargerId,
          startTime: { gte: startDate },
        },
      }),
      this.prisma.session.aggregate({
        where: {
          chargerId,
          startTime: { gte: startDate },
        },
        _sum: {
          energyConsumed: true,
        },
      }),
      this.prisma.$queryRaw`
        SELECT AVG(EXTRACT(EPOCH FROM (end_time - start_time))/3600) as avg_hours
        FROM sessions
        WHERE charger_id = ${chargerId}
        AND start_time >= ${startDate}
        AND end_time IS NOT NULL
      `,
    ]);

    return {
      totalSessions,
      totalEnergy: totalEnergy._sum.energyConsumed || 0,
      averageSessionTimeHours: averageSessionTime[0]?.avg_hours || 0,
    };
  }

  // Expose Prisma client for advanced usage
  get client() {
    return this.prisma;
  }
}

// Export singleton instance
const prismaService = new PrismaService();
export default prismaService;


