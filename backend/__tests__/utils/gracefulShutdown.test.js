/**
 * Graceful Shutdown Tests
 */

import { shutdownManager, shutdownHandlers } from '../../utils/gracefulShutdown.js';

describe('Graceful Shutdown', () => {
  beforeEach(() => {
    // Reset shutdown manager state before each test
    shutdownManager.services.clear();
    shutdownManager.shuttingDown = false;
  });

  describe('shutdownManager', () => {
    test('should register services with priority', () => {
      const handler = jest.fn().mockResolvedValue();
      
      shutdownManager.register('test-service', handler, 10);

      expect(shutdownManager.services.size).toBe(1);
      expect(shutdownManager.services.has('test-service')).toBe(true);
    });

    test('should not allow duplicate service names', () => {
      const handler1 = jest.fn();
      const handler2 = jest.fn();
      
      shutdownManager.register('test-service', handler1, 10);
      shutdownManager.register('test-service', handler2, 20);

      expect(shutdownManager.services.size).toBe(1);
    });

    test('should execute shutdown in priority order', async () => {
      const executionOrder = [];
      
      const lowPriority = jest.fn().mockImplementation(async () => {
        executionOrder.push('low');
      });
      const highPriority = jest.fn().mockImplementation(async () => {
        executionOrder.push('high');
      });
      
      shutdownManager.register('low-priority', lowPriority, 30);
      shutdownManager.register('high-priority', highPriority, 10);

      await shutdownManager.shutdown();

      expect(executionOrder).toEqual(['high', 'low']);
    });

    test('should handle shutdown errors gracefully', async () => {
      const errorHandler = jest.fn().mockRejectedValue(new Error('Shutdown failed'));
      const successHandler = jest.fn().mockResolvedValue();
      
      shutdownManager.register('error-service', errorHandler, 10);
      shutdownManager.register('success-service', successHandler, 20);

      // Should not throw, just log errors
      await expect(shutdownManager.shutdown()).resolves.not.toThrow();
      
      expect(errorHandler).toHaveBeenCalled();
      expect(successHandler).toHaveBeenCalled();
    });

    test('should set shuttingDown flag', async () => {
      shutdownManager.register('test', jest.fn().mockResolvedValue(), 10);

      expect(shutdownManager.shuttingDown).toBe(false);
      
      const shutdownPromise = shutdownManager.shutdown();
      
      expect(shutdownManager.shuttingDown).toBe(true);
      
      await shutdownPromise;
    });

    test('should not shutdown twice', async () => {
      const handler = jest.fn().mockResolvedValue();
      shutdownManager.register('test', handler, 10);

      await shutdownManager.shutdown();
      await shutdownManager.shutdown(); // Second call

      expect(handler).toHaveBeenCalledTimes(1);
    });
  });

  describe('shutdownHandlers', () => {
    describe('httpServer', () => {
      test('should close HTTP server', async () => {
        const mockServer = {
          close: jest.fn((callback) => callback())
        };

        const handler = shutdownHandlers.httpServer(mockServer);
        await handler();

        expect(mockServer.close).toHaveBeenCalled();
      });

      test('should handle close errors', async () => {
        const mockServer = {
          close: jest.fn((callback) => callback(new Error('Close failed')))
        };

        const handler = shutdownHandlers.httpServer(mockServer);
        
        // Should reject with error
        await expect(handler()).rejects.toThrow('Close failed');
      });
    });

    describe('websocketServer', () => {
      test('should close WebSocket server', async () => {
        const mockWs = {
          clients: new Set(),
          close: jest.fn()
        };

        const handler = shutdownHandlers.websocketServer(mockWs, 'test-ws');
        await handler();

        expect(mockWs.close).toHaveBeenCalled();
      });

      test('should close all WebSocket connections', async () => {
        const mockClient1 = { close: jest.fn() };
        const mockClient2 = { close: jest.fn() };
        const mockWs = {
          clients: new Set([mockClient1, mockClient2]),
          close: jest.fn()
        };

        const handler = shutdownHandlers.websocketServer(mockWs, 'test-ws');
        await handler();

        expect(mockClient1.close).toHaveBeenCalled();
        expect(mockClient2.close).toHaveBeenCalled();
      });
    });

    describe('database', () => {
      test('should close database connection', async () => {
        const mockDb = {
          close: jest.fn().mockResolvedValue()
        };

        const handler = shutdownHandlers.database(mockDb);
        await handler();

        expect(mockDb.close).toHaveBeenCalled();
      });

      test('should handle database close errors', async () => {
        const mockDb = {
          close: jest.fn().mockRejectedValue(new Error('DB close failed'))
        };

        const handler = shutdownHandlers.database(mockDb);
        
        await expect(handler()).rejects.toThrow('DB close failed');
      });
    });
  });
});

