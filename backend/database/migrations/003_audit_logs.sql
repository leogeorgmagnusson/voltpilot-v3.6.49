-- Migration: Create Audit Logs Table
-- Description: Comprehensive audit logging for compliance and security
-- Created: 2025-10-01

-- Create audit_logs table
CREATE TABLE IF NOT EXISTS audit_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    timestamp TIMESTAMP NOT NULL DEFAULT NOW(),
    request_id VARCHAR(100),
    
    -- Actor information (who performed the action)
    actor_type VARCHAR(50) NOT NULL CHECK (actor_type IN ('user', 'api_key', 'system', 'anonymous')),
    actor_id VARCHAR(100),
    actor_email VARCHAR(255),
    
    -- Action details (what was done)
    action VARCHAR(100) NOT NULL,
    resource_type VARCHAR(100) NOT NULL,
    resource_id VARCHAR(100),
    
    -- Change tracking
    changes JSONB DEFAULT '{}',
    metadata JSONB DEFAULT '{}',
    
    -- Request context
    ip_address INET,
    user_agent TEXT,
    
    -- Result
    status VARCHAR(50) NOT NULL DEFAULT 'success' CHECK (status IN ('success', 'failure', 'partial')),
    error_message TEXT,
    
    -- Timestamps
    created_at TIMESTAMP DEFAULT NOW()
);

-- Indexes for common queries
CREATE INDEX IF NOT EXISTS idx_audit_logs_timestamp ON audit_logs(timestamp DESC);
CREATE INDEX IF NOT EXISTS idx_audit_logs_actor_id ON audit_logs(actor_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_action ON audit_logs(action);
CREATE INDEX IF NOT EXISTS idx_audit_logs_resource ON audit_logs(resource_type, resource_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_request_id ON audit_logs(request_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_status ON audit_logs(status) WHERE status = 'failure';

-- JSONB indexes for querying metadata
CREATE INDEX IF NOT EXISTS idx_audit_logs_changes ON audit_logs USING gin(changes);
CREATE INDEX IF NOT EXISTS idx_audit_logs_metadata ON audit_logs USING gin(metadata);

-- Partitioning strategy (optional - for high-volume systems)
-- Partition by month for easier archival
-- CREATE TABLE audit_logs_2025_10 PARTITION OF audit_logs
--   FOR VALUES FROM ('2025-10-01') TO ('2025-11-01');

-- View for common audit queries
CREATE OR REPLACE VIEW recent_audit_logs AS
SELECT 
    id,
    timestamp,
    actor_email,
    action,
    resource_type,
    resource_id,
    status,
    ip_address
FROM audit_logs
WHERE timestamp >= NOW() - INTERVAL '7 days'
ORDER BY timestamp DESC
LIMIT 1000;

-- View for failed actions (security monitoring)
CREATE OR REPLACE VIEW failed_audit_logs AS
SELECT 
    id,
    timestamp,
    actor_id,
    actor_email,
    action,
    resource_type,
    error_message,
    ip_address,
    user_agent
FROM audit_logs
WHERE status = 'failure'
  AND timestamp >= NOW() - INTERVAL '30 days'
ORDER BY timestamp DESC;

-- View for high-risk actions
CREATE OR REPLACE VIEW high_risk_audit_logs AS
SELECT 
    id,
    timestamp,
    actor_email,
    action,
    resource_type,
    resource_id,
    changes,
    ip_address
FROM audit_logs
WHERE action IN (
    'user.deleted',
    'user.role_changed',
    'ocpp.reset',
    'ocpp.update_firmware',
    'api_key.created',
    'api_key.revoked',
    'data.exported'
)
  AND timestamp >= NOW() - INTERVAL '90 days'
ORDER BY timestamp DESC;

-- Function to automatically clean up old audit logs
CREATE OR REPLACE FUNCTION cleanup_old_audit_logs(retention_days INTEGER DEFAULT 365)
RETURNS INTEGER AS $$
DECLARE
    deleted_count INTEGER;
BEGIN
    DELETE FROM audit_logs
    WHERE timestamp < NOW() - (retention_days || ' days')::INTERVAL;
    
    GET DIAGNOSTICS deleted_count = ROW_COUNT;
    
    RETURN deleted_count;
END;
$$ LANGUAGE plpgsql;

-- Comment on table and columns
COMMENT ON TABLE audit_logs IS 'Comprehensive audit log for all system actions';
COMMENT ON COLUMN audit_logs.actor_type IS 'Type of entity performing the action: user, api_key, system, anonymous';
COMMENT ON COLUMN audit_logs.action IS 'Action performed, in format: resource.action (e.g., user.created)';
COMMENT ON COLUMN audit_logs.changes IS 'JSONB field containing before/after values for updates';
COMMENT ON COLUMN audit_logs.metadata IS 'Additional context about the request';

-- Grant permissions (adjust based on your user roles)
-- GRANT SELECT ON audit_logs TO readonly_user;
-- GRANT SELECT, INSERT ON audit_logs TO backend_service;
-- GRANT ALL ON audit_logs TO admin_user;

