/**
 * Error Handler Middleware Tests
 */

import {
  AppError,
  ValidationError,
  AuthenticationError,
  NotFoundError,
  asyncHandler,
  errorHandler
} from '../../middleware/errorHandler.js';

describe('Error Handler Middleware', () => {
  describe('Error Classes', () => {
    test('AppError should create error with correct properties', () => {
      const error = new AppError('Test error', 400, 'test-error');
      
      expect(error.message).toBe('Test error');
      expect(error.statusCode).toBe(400);
      expect(error.type).toBe('test-error');
      expect(error.isOperational).toBe(true);
    });

    test('ValidationError should default to 400 status', () => {
      const error = new ValidationError('Invalid input', { field: 'email' });
      
      expect(error.statusCode).toBe(400);
      expect(error.type).toBe('validation-error');
      expect(error.details).toEqual({ field: 'email' });
    });

    test('AuthenticationError should default to 401 status', () => {
      const error = new AuthenticationError('Please login');
      
      expect(error.statusCode).toBe(401);
      expect(error.type).toBe('authentication-required');
    });

    test('NotFoundError should create descriptive message', () => {
      const error = new NotFoundError('User', '123');
      
      expect(error.message).toBe("User with identifier '123' not found");
      expect(error.statusCode).toBe(404);
      expect(error.type).toBe('resource-not-found');
    });
  });

  describe('asyncHandler', () => {
    test('should handle successful async function', async () => {
      const handler = asyncHandler(async (req, res) => {
        res.json({ success: true });
      });

      const mockReq = {};
      const mockRes = {
        json: jest.fn()
      };
      const mockNext = jest.fn();

      await handler(mockReq, mockRes, mockNext);

      expect(mockRes.json).toHaveBeenCalledWith({ success: true });
      expect(mockNext).not.toHaveBeenCalled();
    });

    test('should catch async errors and pass to next', async () => {
      const testError = new Error('Async error');
      const handler = asyncHandler(async () => {
        throw testError;
      });

      const mockReq = {};
      const mockRes = {};
      const mockNext = jest.fn();

      await handler(mockReq, mockRes, mockNext);

      expect(mockNext).toHaveBeenCalledWith(testError);
    });
  });

  describe('errorHandler', () => {
    let mockReq, mockRes, mockNext;

    beforeEach(() => {
      mockReq = {
        method: 'GET',
        path: '/test',
        ip: '127.0.0.1',
        headers: { 'user-agent': 'test-agent' },
        id: 'test-request-id'
      };
      mockRes = {
        status: jest.fn().mockReturnThis(),
        json: jest.fn().mockReturnThis(),
        setHeader: jest.fn()
      };
      mockNext = jest.fn();
    });

    test('should handle AppError correctly', () => {
      const error = new AppError('Test error', 400, 'test-error');
      
      errorHandler(error, mockReq, mockRes, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(400);
      expect(mockRes.setHeader).toHaveBeenCalledWith(
        'Content-Type',
        'application/problem+json; charset=utf-8'
      );
      expect(mockRes.json).toHaveBeenCalledWith(
        expect.objectContaining({
          type: 'test-error',
          status: 400,
          detail: 'Test error',
          requestId: 'test-request-id'
        })
      );
    });

    test('should handle ValidationError with details', () => {
      const error = new ValidationError('Validation failed', {
        field: 'email',
        reason: 'invalid format'
      });
      
      errorHandler(error, mockReq, mockRes, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(400);
      expect(mockRes.json).toHaveBeenCalledWith(
        expect.objectContaining({
          errors: {
            field: 'email',
            reason: 'invalid format'
          }
        })
      );
    });

    test('should format RFC 7807 problem details', () => {
      const error = new NotFoundError('Resource', '123');
      
      errorHandler(error, mockReq, mockRes, mockNext);

      expect(mockRes.json).toHaveBeenCalledWith(
        expect.objectContaining({
          type: 'resource-not-found',
          title: 'NotFoundError',
          status: 404,
          detail: expect.stringContaining('not found'),
          instance: 'GET /test',
          requestId: 'test-request-id'
        })
      );
    });

    test('should default to 500 for unknown errors', () => {
      const error = new Error('Unknown error');
      
      errorHandler(error, mockReq, mockRes, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(500);
    });
  });
});

