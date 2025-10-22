# Backend Middleware Integration Guide

## 🎯 Overview

This guide shows how to integrate the new production-ready middleware into `server.js`.

## 📦 New Middleware Components

### 1. **Rate Limiting** (`middleware/rateLimiter.js`)
- Per-IP limiting for public endpoints
- Per-API-key limiting for authenticated requests
- Specialized limiters for auth endpoints and WebSocket connections

### 2. **Request ID Tracking** (`middleware/requestId.js`)
- Unique ID for every request
- Distributed tracing support
- Log correlation across services

### 3. **Error Handling** (`middleware/errorHandler.js`)
- RFC 7807 compliant (Problem Details for HTTP APIs)
- Standardized error responses
- Automatic error logging and tracking

### 4. **Audit Logging** (`middleware/auditLog.js`)
- Tracks all admin and sensitive actions
- Compliance-ready (GDPR, SOC2, ISO 27001)
- Queryable audit trail

### 5. **Configuration** (`config/index.mjs`)
- Centralized configuration management
- Type-safe environment variable parsing
- Startup validation

---

## 🚀 Integration Steps

### Step 1: Add Imports to `server.js`

```javascript
// Add at the top of server.js, after existing imports:

import config from './config/index.mjs';
import { requestIdMiddleware } from './middleware/requestId.js';
import { 
  standardLimiter, 
  authLimiter, 
  websocketConnectionLimiter,
  rateLimitLogger 
} from './middleware/rateLimiter.js';
import { 
  errorHandler, 
  notFoundHandler, 
  setupGlobalErrorHandlers,
  asyncHandler 
} from './middleware/errorHandler.js';
import { 
  auditMiddleware, 
  logAudit, 
  initAuditLogger,
  AuditAction,
  ResourceType 
} from './middleware/auditLog.js';
```

### Step 2: Apply Middleware in Correct Order

```javascript
// Replace or add after helmet() and compression():

// 1. Request ID (must be first for logging)
app.use(requestIdMiddleware);

// 2. Rate limiting (protect before processing)
app.use(standardLimiter);
app.use(rateLimitLogger);

// 3. Existing middleware (body parser, cors, etc.)
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
// ... other middleware ...
```

### Step 3: Apply Endpoint-Specific Rate Limiters

```javascript
// Authentication endpoints (stricter limits)
app.post('/api/auth/login', authLimiter, asyncHandler(async (req, res) => {
  // Login logic
}));

app.post('/api/auth/register', authLimiter, asyncHandler(async (req, res) => {
  // Register logic
}));

// WebSocket upgrade (connection limiting)
ocppWss.on('upgrade', websocketConnectionLimiter, (request, socket, head) => {
  // Existing WebSocket logic
});
```

### Step 4: Add Audit Logging to Critical Endpoints

```javascript
// Example: Station configuration changes
app.put('/api/stations/:id/configure', 
  authMiddleware,  // Existing auth
  auditMiddleware(AuditAction.STATION_CONFIGURED, ResourceType.STATION),
  asyncHandler(async (req, res) => {
    // Configuration logic
    const updated = await updateStationConfig(req.params.id, req.body);
    res.json(updated);
  })
);

// Example: Manual audit logging in OCPP commands
app.post('/api/ocpp/:chargerId/remote-start',
  authMiddleware,
  asyncHandler(async (req, res) => {
    const result = await ocppManager.remoteStartTransaction(req.params.chargerId, req.body);
    
    // Log the high-value action
    await logAudit(req, AuditAction.OCPP_REMOTE_START, ResourceType.STATION, {
      resourceId: req.params.chargerId,
      changes: req.body,
      status: 'success',
    });
    
    res.json(result);
  })
);
```

### Step 5: Add Error Handlers (MUST BE LAST)

```javascript
// Add before app.listen():

// 404 handler for unknown routes
app.use(notFoundHandler);

// Global error handler (must be last)
app.use(errorHandler);

// Setup global error handlers for unhandled rejections
setupGlobalErrorHandlers();
```

### Step 6: Initialize Audit Logger with Database

```javascript
// After database connection is established:
initAuditLogger(dbManager);
```

### Step 7: Use Configuration Instead of process.env

```javascript
// BEFORE:
const PORT = process.env.PORT || 3001;
const DB_HOST = process.env.DB_HOST || 'localhost';

// AFTER:
const PORT = config.server.port;
const DB_HOST = config.database.host;
```

---

## 📝 Usage Examples

### Example 1: Protected API Endpoint with Audit

```javascript
app.delete('/api/users/:id',
  authMiddleware,
  auditMiddleware(AuditAction.USER_DELETED, ResourceType.USER),
  asyncHandler(async (req, res) => {
    const user = await deleteUser(req.params.id);
    res.json({ success: true, user });
  })
);
```

### Example 2: Custom Rate Limiting

```javascript
import { createRateLimiter } from './middleware/rateLimiter.js';

// 10 requests per minute for heavy operation
const heavyOperationLimiter = createRateLimiter(10, 60000);

app.post('/api/reports/generate', 
  authMiddleware,
  heavyOperationLimiter,
  asyncHandler(async (req, res) => {
    const report = await generateHeavyReport(req.body);
    res.json(report);
  })
);
```

### Example 3: Manual Audit Logging

```javascript
app.post('/api/export/sessions',
  authMiddleware,
  asyncHandler(async (req, res) => {
    const data = await exportSessionData(req.query);
    
    // Log the data export
    await logAudit(req, AuditAction.DATA_EXPORTED, ResourceType.SESSION, {
      metadata: {
        recordCount: data.length,
        dateRange: req.query.dateRange,
      },
      status: 'success',
    });
    
    res.json(data);
  })
);
```

### Example 4: Error Handling with Custom Errors

```javascript
import { NotFoundError, ValidationError } from './middleware/errorHandler.js';

app.get('/api/stations/:id',
  authMiddleware,
  asyncHandler(async (req, res) => {
    const station = await getStation(req.params.id);
    
    if (!station) {
      throw new NotFoundError('Station', req.params.id);
    }
    
    res.json(station);
  })
);

app.post('/api/stations',
  authMiddleware,
  asyncHandler(async (req, res) => {
    // Validate input
    if (!req.body.name || !req.body.location) {
      throw new ValidationError('Missing required fields', {
        required: ['name', 'location'],
        received: Object.keys(req.body),
      });
    }
    
    const station = await createStation(req.body);
    res.status(201).json(station);
  })
);
```

---

## 🔍 Monitoring & Observability

### View Audit Logs

```javascript
// Get recent audit logs (last 50)
app.get('/api/admin/audit-logs',
  authMiddleware,
  requireRole('admin'),
  asyncHandler(async (req, res) => {
    const logs = await auditLogger.getRecent(50);
    res.json(logs);
  })
);

// Query audit logs with filters
app.get('/api/admin/audit-logs/search',
  authMiddleware,
  requireRole('admin'),
  asyncHandler(async (req, res) => {
    const logs = await auditLogger.query({
      actorId: req.query.userId,
      action: req.query.action,
      resourceType: req.query.resourceType,
      startDate: req.query.startDate,
      endDate: req.query.endDate,
      limit: parseInt(req.query.limit) || 100,
    });
    res.json(logs);
  })
);
```

### Check Rate Limit Status

```javascript
// Clients can check their rate limit status from response headers:
// RateLimit-Limit: 100
// RateLimit-Remaining: 75
// RateLimit-Reset: 1696175400
```

### Request Tracing

Every response includes:
```
X-Request-ID: 123e4567-e89b-12d3-a456-426614174000
```

Use this ID to trace requests across logs, errors, and audit entries.

---

## ⚠️ Important Notes

1. **Middleware Order Matters!**
   - Request ID must be first
   - Rate limiting before authentication
   - Error handlers must be last

2. **Use `asyncHandler` for Async Routes**
   - Automatically catches errors in async functions
   - Passes them to error handler

3. **Audit High-Value Actions**
   - User management (create, delete, role changes)
   - OCPP commands (remote start/stop, reset, firmware updates)
   - Data exports
   - Configuration changes

4. **Configuration**
   - Always use `config` object instead of `process.env`
   - Validates on startup to catch issues early

5. **Error Responses**
   - All errors return RFC 7807 format
   - Consistent structure for client parsing
   - Stack traces only in development

---

## 🧪 Testing

### Test Rate Limiting

```bash
# Should succeed (within limit)
for i in {1..50}; do curl http://localhost:3001/api/stations; done

# Should return 429 (rate limit exceeded)
for i in {1..200}; do curl http://localhost:3001/api/stations; done
```

### Test Error Handling

```bash
# 404 error
curl http://localhost:3001/api/nonexistent

# Expected response:
{
  "type": "resource-not-found",
  "title": "NotFoundError",
  "status": 404,
  "detail": "Route '/api/nonexistent' not found",
  "instance": "GET /api/nonexistent",
  "requestId": "123e4567-e89b-12d3-a456-426614174000"
}
```

### Test Audit Logging

```bash
# Perform an action
curl -X POST http://localhost:3001/api/stations \
  -H "Authorization: Bearer <token>" \
  -H "Content-Type: application/json" \
  -d '{"name": "Test Station", "location": "Test Location"}'

# Check audit logs
curl http://localhost:3001/api/admin/audit-logs \
  -H "Authorization: Bearer <admin-token>"
```

---

## 📊 Success Metrics

After integration, you should see:

- ✅ Every request has a unique `X-Request-ID` header
- ✅ Rate limiting responses include `RateLimit-*` headers
- ✅ All errors return consistent RFC 7807 format
- ✅ Audit logs capture admin actions in database
- ✅ Structured logs with request IDs in console
- ✅ No more scattered `process.env` calls

---

## 🚀 Next Steps

1. Integrate middleware into `server.js`
2. Test each feature individually
3. Update existing endpoints to use `asyncHandler`
4. Add audit logging to critical endpoints
5. Monitor logs and metrics
6. Iterate and improve

---

**Ready to make your CSMS production-grade! 🎉**

