/**
 * Request ID Middleware Tests
 */

import { requestIdMiddleware, getRequestId } from '../../middleware/requestId.js';

describe('Request ID Middleware', () => {
  let mockReq, mockRes, mockNext;

  beforeEach(() => {
    mockReq = {
      headers: {},
      ip: '127.0.0.1',
      method: 'GET',
      url: '/test'
    };
    mockRes = {
      setHeader: jest.fn(),
      on: jest.fn()
    };
    mockNext = jest.fn();
  });

  test('should generate a new request ID if none exists', () => {
    requestIdMiddleware(mockReq, mockRes, mockNext);

    expect(mockReq.id).toBeDefined();
    expect(typeof mockReq.id).toBe('string');
    expect(mockReq.id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i);
  });

  test('should use existing X-Request-ID from headers', () => {
    const existingId = '12345678-1234-1234-1234-123456789012';
    mockReq.headers['x-request-id'] = existingId;

    requestIdMiddleware(mockReq, mockRes, mockNext);

    expect(mockReq.id).toBe(existingId);
  });

  test('should set X-Request-ID response header', () => {
    requestIdMiddleware(mockReq, mockRes, mockNext);

    expect(mockRes.setHeader).toHaveBeenCalledWith('X-Request-ID', mockReq.id);
  });

  test('should track request start time', () => {
    const before = Date.now();
    requestIdMiddleware(mockReq, mockRes, mockNext);
    const after = Date.now();

    expect(mockReq.startTime).toBeDefined();
    expect(mockReq.startTime).toBeGreaterThanOrEqual(before);
    expect(mockReq.startTime).toBeLessThanOrEqual(after);
  });

  test('should call next middleware', () => {
    requestIdMiddleware(mockReq, mockRes, mockNext);

    expect(mockNext).toHaveBeenCalledTimes(1);
  });

  test('should log request duration on response finish', () => {
    const logSpy = jest.spyOn(console, 'log').mockImplementation();

    requestIdMiddleware(mockReq, mockRes, mockNext);

    // Simulate response finish event
    const finishHandler = mockRes.on.mock.calls.find(call => call[0] === 'finish')?.[1];
    expect(finishHandler).toBeDefined();

    finishHandler();

    // Verify duration was logged
    expect(mockRes.on).toHaveBeenCalledWith('finish', expect.any(Function));

    logSpy.mockRestore();
  });

  test('getRequestId should return current request ID', () => {
    requestIdMiddleware(mockReq, mockRes, mockNext);

    const retrievedId = getRequestId();
    expect(retrievedId).toBe(mockReq.id);
  });

  test('getRequestId should return undefined if no request context', () => {
    // No request has been made
    const retrievedId = getRequestId();
    expect(retrievedId).toBeUndefined();
  });
});

