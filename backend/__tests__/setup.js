/**
 * Jest Test Setup
 * 
 * Global setup for all tests
 */

// Set test environment
process.env.NODE_ENV = 'test';
process.env.DB_HOST = 'localhost';
process.env.DB_PORT = '5433';
process.env.DB_NAME = 'voltpilot_test';
process.env.DB_USER = 'postgres';
process.env.DB_PASSWORD = 'password';
process.env.JWT_SECRET = 'test-secret-key-for-testing-only';
process.env.LOG_LEVEL = 'error'; // Reduce log noise in tests

// Mock logger to reduce noise (but keep it simple for ES modules)
const originalLog = console.log;
const originalDebug = console.debug;
const originalInfo = console.info;
const originalWarn = console.warn;

// Suppress most logs during tests
console.log = () => {};
console.debug = () => {};
console.info = () => {};
console.warn = () => {};

