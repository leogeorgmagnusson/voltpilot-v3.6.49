/**
 * Graceful Shutdown Manager
 * 
 * Handles clean shutdown of all services:
 * - HTTP server
 * - WebSocket connections
 * - Database connections
 * - Background jobs
 * - External integrations
 * 
 * Ensures no data loss and clean resource cleanup
 */

import { setShuttingDown } from '../middleware/healthCheck.js';

/**
 * Graceful shutdown manager
 */
class GracefulShutdownManager {
  constructor() {
    this.services = new Map();
    this.isShuttingDown = false;
    this.shutdownTimeout = 30000; // 30 seconds max for shutdown
    this.forceExitTimeout = null;
  }
  
  /**
   * Register a service for graceful shutdown
   * 
   * @param {string} name - Service name
   * @param {Function} shutdownFn - Async function to call on shutdown
   * @param {number} priority - Lower number = shuts down first (default: 100)
   */
  register(name, shutdownFn, priority = 100) {
    this.services.set(name, {
      name,
      shutdownFn,
      priority,
      status: 'registered',
    });
    
    console.log(`📋 Registered shutdown handler: ${name} (priority: ${priority})`);
  }
  
  /**
   * Start graceful shutdown process
   */
  async shutdown(signal = 'SIGTERM') {
    if (this.isShuttingDown) {
      console.log('⏳ Shutdown already in progress...');
      return;
    }
    
    this.isShuttingDown = true;
    setShuttingDown(true);
    
    console.log(`\n🔄 Graceful shutdown initiated (signal: ${signal})`);
    console.log(`⏰ Shutdown timeout: ${this.shutdownTimeout}ms`);
    
    // Set force exit timeout
    this.forceExitTimeout = setTimeout(() => {
      console.error('❌ Shutdown timeout exceeded! Forcing exit...');
      process.exit(1);
    }, this.shutdownTimeout);
    
    try {
      // Sort services by priority (lower first)
      const sortedServices = Array.from(this.services.values())
        .sort((a, b) => a.priority - b.priority);
      
      console.log(`📊 Shutting down ${sortedServices.length} services...`);
      
      // Shutdown each service in priority order
      for (const service of sortedServices) {
        try {
          console.log(`🔄 Shutting down: ${service.name}...`);
          service.status = 'shutting_down';
          
          const startTime = Date.now();
          await service.shutdownFn();
          const duration = Date.now() - startTime;
          
          service.status = 'shutdown';
          console.log(`✅ ${service.name} shut down successfully (${duration}ms)`);
        } catch (error) {
          service.status = 'error';
          console.error(`❌ Error shutting down ${service.name}:`, error.message);
          // Continue with other services even if one fails
        }
      }
      
      // Clear force exit timeout
      if (this.forceExitTimeout) {
        clearTimeout(this.forceExitTimeout);
      }
      
      console.log('✅ All services shut down successfully');
      console.log('👋 Goodbye!\n');
      
      process.exit(0);
    } catch (error) {
      console.error('❌ Error during shutdown:', error);
      process.exit(1);
    }
  }
  
  /**
   * Setup signal handlers for graceful shutdown
   */
  setupSignalHandlers() {
    // Handle SIGTERM (e.g., from Docker, Kubernetes)
    process.on('SIGTERM', () => {
      console.log('\n📡 SIGTERM received');
      this.shutdown('SIGTERM');
    });
    
    // Handle SIGINT (e.g., Ctrl+C)
    process.on('SIGINT', () => {
      console.log('\n📡 SIGINT received');
      this.shutdown('SIGINT');
    });
    
    // Handle uncaught exceptions
    process.on('uncaughtException', (error) => {
      console.error('❌ Uncaught Exception:', error);
      this.shutdown('uncaughtException');
    });
    
    // Handle unhandled rejections
    process.on('unhandledRejection', (reason, promise) => {
      console.error('❌ Unhandled Rejection at:', promise, 'reason:', reason);
      // In production, we might want to shutdown on unhandled rejections
      if (process.env.NODE_ENV === 'production') {
        this.shutdown('unhandledRejection');
      }
    });
    
    console.log('📡 Signal handlers registered for graceful shutdown');
  }
}

// Singleton instance
export const shutdownManager = new GracefulShutdownManager();

/**
 * Helper to create shutdown handlers for common services
 */
export const shutdownHandlers = {
  /**
   * HTTP Server shutdown handler
   */
  httpServer: (server) => {
    return () => new Promise((resolve, reject) => {
      console.log('🌐 Stopping HTTP server...');
      
      // Stop accepting new connections
      server.close((error) => {
        if (error) {
          console.error('❌ Error closing HTTP server:', error.message);
          reject(error);
        } else {
          console.log('✅ HTTP server closed');
          resolve();
        }
      });
      
      // Force close after timeout
      setTimeout(() => {
        console.warn('⚠️  Forcing HTTP server close...');
        resolve();
      }, 10000); // 10 second timeout
    });
  },
  
  /**
   * WebSocket server shutdown handler
   */
  websocketServer: (wss, name = 'WebSocket') => {
    return () => new Promise((resolve) => {
      console.log(`🔌 Closing ${name} connections...`);
      
      // Close all client connections
      let closedCount = 0;
      const totalClients = wss.clients.size;
      
      wss.clients.forEach((client) => {
        try {
          client.close(1001, 'Server shutting down');
          closedCount++;
        } catch (error) {
          console.error(`Error closing ${name} client:`, error.message);
        }
      });
      
      // Close the server
      wss.close(() => {
        console.log(`✅ ${name} server closed (${closedCount}/${totalClients} clients)`);
        resolve();
      });
      
      // Force resolve after timeout
      setTimeout(() => {
        console.warn(`⚠️  Forcing ${name} close...`);
        resolve();
      }, 5000);
    });
  },
  
  /**
   * Database connection shutdown handler
   */
  database: (dbManager) => {
    return async () => {
      console.log('🗄️  Closing database connections...');
      
      try {
        await dbManager.close();
        console.log('✅ Database connections closed');
      } catch (error) {
        console.error('❌ Error closing database:', error.message);
        throw error;
      }
    };
  },
  
  /**
   * Background jobs shutdown handler
   */
  backgroundJobs: (jobQueue) => {
    return async () => {
      console.log('⏱️  Stopping background jobs...');
      
      try {
        // Wait for current jobs to complete
        await jobQueue.close(5000); // 5 second wait
        console.log('✅ Background jobs stopped');
      } catch (error) {
        console.error('❌ Error stopping jobs:', error.message);
        throw error;
      }
    };
  },
  
  /**
   * Generic async cleanup handler
   */
  cleanup: (name, cleanupFn) => {
    return async () => {
      console.log(`🧹 Running cleanup: ${name}...`);
      
      try {
        await cleanupFn();
        console.log(`✅ Cleanup completed: ${name}`);
      } catch (error) {
        console.error(`❌ Cleanup error (${name}):`, error.message);
        throw error;
      }
    };
  },
};

/**
 * Example usage:
 * 
 * // In server.js:
 * 
 * import { shutdownManager, shutdownHandlers } from './utils/gracefulShutdown.js';
 * 
 * // Register services (lower priority shuts down first)
 * shutdownManager.register('http', shutdownHandlers.httpServer(server), 10);
 * shutdownManager.register('websocket', shutdownHandlers.websocketServer(wss), 20);
 * shutdownManager.register('database', shutdownHandlers.database(dbManager), 30);
 * 
 * // Setup signal handlers
 * shutdownManager.setupSignalHandlers();
 */

export default {
  shutdownManager,
  shutdownHandlers,
};

