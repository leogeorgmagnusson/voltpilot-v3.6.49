# VoltPilot CSMS - Production-Ready Implementation Plan

## Current Status: Option B (Incremental Improvements)

### ✅ Completed
- [x] Fixed OCPP message handling validation
- [x] Created `.env.example` with comprehensive configuration
- [x] Backend running on configurable PORT
- [x] Basic CORS and Helmet security
- [x] PostgreSQL database with Docker support
- [x] WebSocket OCPP endpoint
- [x] SSE streaming for real-time updates
- [x] Basic authentication

### 🚧 In Progress
- [ ] OCPP message format debugging (object vs array issue with simulators)

### 📋 Next Steps (Option B - Days 1-5)

#### Day 1: Core Infrastructure
1. **Rate Limiting** (2-3 hours)
   - Install `express-rate-limit`
   - Per-IP limiting for public endpoints
   - Per-API-key limiting for authenticated endpoints
   - Configurable limits via .env

2. **Idempotency** (2-3 hours)
   - Add `idempotency_keys` table
   - Middleware for POST/PUT endpoints
   - Cache responses for 24 hours

3. **Configuration Management** (1-2 hours)
   - Create `config/` directory
   - Centralize all env var access
   - Validation on startup

#### Day 2: Security & Compliance
4. **Audit Logging** (3-4 hours)
   - Create `audit_logs` table
   - Middleware to log admin actions
   - Log: who, what, when, IP, changes
   - Query interface for admins

5. **Error Handling** (2-3 hours)
   - Standardize to RFC 7807 (problem+json)
   - Global error middleware
   - Consistent status codes
   - Error tracking hooks (Sentry-ready)

#### Day 3: Documentation & Testing
6. **OpenAPI Documentation** (3-4 hours)
   - Install `swagger-jsdoc` + `swagger-ui-express`
   - Document existing endpoints
   - Serve at `/docs`
   - Auto-generate from JSDoc comments

7. **Basic Test Suite** (4-5 hours)
   - Setup Jest + Supertest
   - Unit tests for critical utils
   - Integration tests for auth
   - E2E tests for OCPP flow
   - CI/CD pipeline (GitHub Actions)

#### Day 4: OCPP Completion
8. **Complete OCPP 1.6J Handlers** (4-6 hours)
   - Missing handlers:
     - FirmwareStatusNotification ✅
     - DiagnosticsStatusNotification ✅
     - TriggerMessage (needs work)
     - DataTransfer
     - GetDiagnostics
     - UpdateFirmware
   - Proper state machines
   - Transaction lifecycle validation

9. **OCPP Message Format Fix** (2-3 hours)
   - Debug why simulators send objects
   - Add message schema validation
   - Better error messages
   - Support both OCPP 1.6J and 2.0.1 formats

#### Day 5: Observability & Polish
10. **Enhanced Logging** (2-3 hours)
    - Structured logging (Winston/Pino)
    - Request IDs
    - PII redaction
    - Log levels per module

11. **Health Checks** (1-2 hours)
    - `/healthz` - liveness
    - `/readyz` - readiness (DB, cache, etc.)
    - Graceful shutdown

12. **Prometheus Metrics** (2-3 hours)
    - Install `prom-client`
    - Expose `/metrics`
    - Track: requests, latency, DB queries, WebSocket connections
    - OCPP-specific metrics

### 📊 **Option A - Migration Plan (Weeks 2-4)**

After Option B is complete and stable, we'll plan:

1. **Week 2: Prisma Migration**
   - Design comprehensive schema
   - Write migration scripts
   - Test with production data clone
   - Deploy with zero downtime

2. **Week 3: Advanced Features**
   - Multi-tenant RBAC
   - OCPI integration
   - Tariffs & CDRs
   - Webhooks

3. **Week 4: Production Hardening**
   - Load testing
   - Security audit
   - Performance optimization
   - Documentation completion

### 🎯 **Success Criteria**

**Option B Complete When:**
- ✅ All endpoints have rate limiting
- ✅ Idempotency prevents duplicate transactions
- ✅ Audit log tracks all admin actions
- ✅ OpenAPI docs available at `/docs`
- ✅ Test coverage > 60% for critical paths
- ✅ All OCPP 1.6J handlers implemented
- ✅ Prometheus metrics exposed
- ✅ Health checks working
- ✅ OCPP simulators connect and charge correctly
- ✅ Zero crashes in 24-hour soak test

### 📝 **Implementation Notes**

#### Rate Limiting Strategy
```javascript
// Public endpoints: 100 req/15min per IP
// Authenticated endpoints: 1000 req/15min per user
// OCPP WebSocket: No rate limit (but connection limit)
```

#### Idempotency Key Format
```
Idempotency-Key: <UUID>
Valid for: 24 hours
Stored: Redis or PostgreSQL
```

#### Audit Log Format
```json
{
  "timestamp": "2025-10-01T12:00:00Z",
  "actor_id": "user-123",
  "action": "station.update",
  "resource_type": "station",
  "resource_id": "station-456",
  "changes": {...},
  "ip_address": "192.168.1.1",
  "user_agent": "..."
}
```

### 🚨 **Known Issues to Address**

1. **OCPP Simulator Format** - Sending objects instead of arrays
2. **Session Cleanup** - Orphaned sessions accumulating
3. **Missing OCPP Handlers** - Some OCPP 1.6J calls not implemented
4. **No Request IDs** - Hard to trace requests across logs
5. **Unhandled Rejections** - Some async errors not caught
6. **No Input Validation** - Need zod schemas for all endpoints
7. **Hardcoded Secrets** - Some configs not in .env

### 📚 **Resources**

- [OCPP 1.6J Spec](https://www.openchargealliance.org/protocols/ocpp-16/)
- [OCPP 2.0.1 Spec](https://www.openchargealliance.org/protocols/ocpp-201/)
- [RFC 7807 - Problem Details](https://tools.ietf.org/html/rfc7807)
- [OpenAPI 3.1 Spec](https://swagger.io/specification/)
- [Prometheus Best Practices](https://prometheus.io/docs/practices/naming/)

---

**Last Updated:** 2025-10-01  
**Next Review:** Daily during Option B implementation


