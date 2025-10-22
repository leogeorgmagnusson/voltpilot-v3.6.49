/**
 * Health Check Middleware Tests
 */

import { 
  initHealthChecks,
  healthzHandler,
  readyzHandler,
  setShuttingDown 
} from '../../middleware/healthCheck.js';

describe('Health Check Middleware', () => {
  let mockReq, mockRes;

  beforeEach(() => {
    mockReq = {};
    mockRes = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn().mockReturnThis()
    };
    setShuttingDown(false); // Reset shutdown state
  });

  describe('healthzHandler', () => {
    test('should return 200 OK when application is running', async () => {
      await healthzHandler(mockReq, mockRes);

      expect(mockRes.status).toHaveBeenCalledWith(200);
      expect(mockRes.json).toHaveBeenCalledWith(
        expect.objectContaining({
          status: 'ok',
          message: 'Application is running'
        })
      );
    });

    test('should return 503 when shutting down', async () => {
      setShuttingDown(true);
      
      await healthzHandler(mockReq, mockRes);

      expect(mockRes.status).toHaveBeenCalledWith(503);
      expect(mockRes.json).toHaveBeenCalledWith(
        expect.objectContaining({
          status: 'shutting_down'
        })
      );
    });

    test('should include uptime and environment', async () => {
      await healthzHandler(mockReq, mockRes);

      expect(mockRes.json).toHaveBeenCalledWith(
        expect.objectContaining({
          uptime: expect.any(Number),
          environment: expect.any(String),
          timestamp: expect.any(String)
        })
      );
    });
  });

  describe('readyzHandler', () => {
    test('should return 503 when shutting down', async () => {
      setShuttingDown(true);
      
      await readyzHandler(mockReq, mockRes);

      expect(mockRes.status).toHaveBeenCalledWith(503);
      expect(mockRes.json).toHaveBeenCalledWith(
        expect.objectContaining({
          status: 'not_ready',
          message: 'Application is shutting down'
        })
      );
    });

    test('should check memory usage', async () => {
      await readyzHandler(mockReq, mockRes);

      expect(mockRes.json).toHaveBeenCalledWith(
        expect.objectContaining({
          checks: expect.objectContaining({
            memory: expect.objectContaining({
              status: expect.any(String),
              used: expect.any(String),
              total: expect.any(String)
            })
          })
        })
      );
    });

    test('should check uptime', async () => {
      await readyzHandler(mockReq, mockRes);

      expect(mockRes.json).toHaveBeenCalledWith(
        expect.objectContaining({
          checks: expect.objectContaining({
            uptime: expect.objectContaining({
              status: 'healthy',
              seconds: expect.any(Number)
            })
          })
        })
      );
    });
  });

  describe('initHealthChecks', () => {
    test('should initialize without errors', () => {
      const mockDbManager = { query: jest.fn() };
      expect(() => {
        initHealthChecks({ dbManager: mockDbManager });
      }).not.toThrow();
    });
  });
});

