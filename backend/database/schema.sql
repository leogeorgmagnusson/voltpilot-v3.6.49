-- PostgreSQL Database Schema for OCPP Charging Station Management System
-- Based on CitrineOS Core architecture

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Chargers table
CREATE TABLE IF NOT EXISTS chargers (
    id VARCHAR(50) PRIMARY KEY,
    vendor VARCHAR(100) NOT NULL,
    model VARCHAR(100) NOT NULL,
    serial_number VARCHAR(100),
    firmware_version VARCHAR(50),
    status VARCHAR(20) DEFAULT 'Unavailable',
    error_code VARCHAR(50) DEFAULT 'NoError',
    last_heartbeat TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Connectors table
CREATE TABLE IF NOT EXISTS connectors (
    id SERIAL PRIMARY KEY,
    charger_id VARCHAR(50) REFERENCES chargers(id) ON DELETE CASCADE,
    connector_number INTEGER NOT NULL,
    status VARCHAR(20) DEFAULT 'Unavailable',
    error_code VARCHAR(50) DEFAULT 'NoError',
    last_status_update TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(charger_id, connector_number)
);

-- Transactions table
CREATE TABLE IF NOT EXISTS transactions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    charger_id VARCHAR(50) REFERENCES chargers(id),
    connector_id INTEGER,
    transaction_id VARCHAR(100) NOT NULL,
    id_tag VARCHAR(50) NOT NULL,
    start_time TIMESTAMP NOT NULL,
    end_time TIMESTAMP,
    meter_start DECIMAL(10,3) DEFAULT 0,
    meter_stop DECIMAL(10,3),
    current_meter_value DECIMAL(10,3) DEFAULT 0,
    power DECIMAL(8,2) DEFAULT 0,
    status VARCHAR(20) DEFAULT 'Active',
    reason VARCHAR(100),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Meter values table
CREATE TABLE IF NOT EXISTS meter_values (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    transaction_id UUID REFERENCES transactions(id) ON DELETE CASCADE,
    connector_id INTEGER REFERENCES connectors(id),
    timestamp TIMESTAMP NOT NULL,
    measurand VARCHAR(50),
    value DECIMAL(15,6),
    unit VARCHAR(10),
    phase VARCHAR(10),
    location VARCHAR(20),
    context VARCHAR(30),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Charging profiles table
CREATE TABLE IF NOT EXISTS charging_profiles (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    charger_id VARCHAR(50) REFERENCES chargers(id) ON DELETE CASCADE,
    connector_id INTEGER REFERENCES connectors(id),
    charging_profile_id INTEGER NOT NULL,
    stack_level INTEGER NOT NULL,
    charging_profile_purpose VARCHAR(30) NOT NULL,
    charging_profile_kind VARCHAR(20) NOT NULL,
    recurrency_kind VARCHAR(10),
    valid_from TIMESTAMP,
    valid_to TIMESTAMP,
    duration INTEGER,
    start_schedule TIMESTAMP,
    charging_rate_unit VARCHAR(5) NOT NULL,
    min_charging_rate DECIMAL(8,2),
    status VARCHAR(20) DEFAULT 'Active',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Charging schedule periods table
CREATE TABLE IF NOT EXISTS charging_schedule_periods (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    charging_profile_id UUID REFERENCES charging_profiles(id) ON DELETE CASCADE,
    start_period INTEGER NOT NULL,
    limit_value DECIMAL(8,2) NOT NULL,
    number_phases INTEGER,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Configuration keys table
CREATE TABLE IF NOT EXISTS configuration_keys (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    charger_id VARCHAR(50) REFERENCES chargers(id) ON DELETE CASCADE,
    key_name VARCHAR(100) NOT NULL,
    value TEXT,
    readonly BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(charger_id, key_name)
);

-- OCPP messages log table
CREATE TABLE IF NOT EXISTS ocpp_messages (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    charger_id VARCHAR(50) REFERENCES chargers(id),
    message_type INTEGER NOT NULL,
    message_id VARCHAR(50) NOT NULL,
    action VARCHAR(50),
    payload JSONB,
    direction VARCHAR(10) NOT NULL, -- 'incoming' or 'outgoing'
    status VARCHAR(20) DEFAULT 'Success',
    error_code VARCHAR(50),
    error_description TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Sessions table (for historical data)
CREATE TABLE IF NOT EXISTS sessions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    charger_id VARCHAR(50) REFERENCES chargers(id),
    connector_id INTEGER REFERENCES connectors(id),
    transaction_id UUID REFERENCES transactions(id),
    start_time TIMESTAMP NOT NULL,
    end_time TIMESTAMP,
    energy_consumed DECIMAL(10,3) DEFAULT 0,
    cost DECIMAL(10,2) DEFAULT 0,
    user_id VARCHAR(50),
    session_type VARCHAR(20) DEFAULT 'Standard',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Sites table
CREATE TABLE IF NOT EXISTS sites (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(100) NOT NULL,
    location VARCHAR(200),
    address TEXT,
    latitude DECIMAL(10, 8),
    longitude DECIMAL(11, 8),
    site_type VARCHAR(20) DEFAULT 'Standard',
    depot_config JSONB,
    total_connectors INTEGER DEFAULT 0,
    available_connectors INTEGER DEFAULT 0,
    total_power DECIMAL(8,2) DEFAULT 0,
    current_power DECIMAL(8,2) DEFAULT 0,
    status VARCHAR(20) DEFAULT 'Active',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Site connectors mapping
CREATE TABLE IF NOT EXISTS site_connectors (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    site_id UUID REFERENCES sites(id) ON DELETE CASCADE,
    charger_id VARCHAR(50) REFERENCES chargers(id) ON DELETE CASCADE,
    connector_id INTEGER REFERENCES connectors(id) ON DELETE CASCADE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Trips table (Depot scheduling)
CREATE TABLE IF NOT EXISTS trips (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    site_id VARCHAR(50) NOT NULL,
    vehicle_id VARCHAR(100) NOT NULL,
    charger_id VARCHAR(50),
    depart_at TIMESTAMP NOT NULL,
    energy_target_kwh DECIMAL(10,2),
    soc_target INTEGER, -- percent 0..100
    min_ready_at TIMESTAMP,
    status VARCHAR(20) DEFAULT 'planned', -- planned | assigned | charging | completed | cancelled
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Assignments table (operator overrides/applied suggestions)
CREATE TABLE IF NOT EXISTS assignments (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    trip_id UUID,
    vehicle_id VARCHAR(100) NOT NULL,
    charger_id VARCHAR(50),
    limit_kw DECIMAL(8,2),
    duration_mins INTEGER,
    status VARCHAR(20) DEFAULT 'planned', -- planned | applied | cancelled
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Preconditioning jobs table (VDV261 integration)
CREATE TABLE IF NOT EXISTS preconditioning_jobs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    site_id VARCHAR(50) NOT NULL,
    vehicle_id VARCHAR(100) NOT NULL,
    trip_id UUID,
    target_temp_celsius DECIMAL(4,1),
    start_at TIMESTAMP NOT NULL,
    duration_mins INTEGER DEFAULT 15,
    status VARCHAR(20) DEFAULT 'scheduled', -- scheduled | running | completed | failed | cancelled
    vdv261_message_id VARCHAR(100), -- optional external ref
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_chargers_status ON chargers(status);
CREATE INDEX IF NOT EXISTS idx_chargers_last_heartbeat ON chargers(last_heartbeat);
CREATE INDEX IF NOT EXISTS idx_connectors_charger_id ON connectors(charger_id);
CREATE INDEX IF NOT EXISTS idx_connectors_status ON connectors(status);
CREATE INDEX IF NOT EXISTS idx_transactions_charger_id ON transactions(charger_id);
CREATE INDEX IF NOT EXISTS idx_transactions_status ON transactions(status);
CREATE INDEX IF NOT EXISTS idx_transactions_start_time ON transactions(start_time);
CREATE INDEX IF NOT EXISTS idx_meter_values_transaction_id ON meter_values(transaction_id);
CREATE INDEX IF NOT EXISTS idx_meter_values_timestamp ON meter_values(timestamp);
CREATE INDEX IF NOT EXISTS idx_charging_profiles_charger_id ON charging_profiles(charger_id);
CREATE INDEX IF NOT EXISTS idx_ocpp_messages_charger_id ON ocpp_messages(charger_id);
CREATE INDEX IF NOT EXISTS idx_ocpp_messages_created_at ON ocpp_messages(created_at);
CREATE INDEX IF NOT EXISTS idx_sessions_charger_id ON sessions(charger_id);
CREATE INDEX IF NOT EXISTS idx_sessions_start_time ON sessions(start_time);
CREATE INDEX IF NOT EXISTS idx_trips_site_id ON trips(site_id);
CREATE INDEX IF NOT EXISTS idx_trips_depart_at ON trips(depart_at);
CREATE INDEX IF NOT EXISTS idx_trips_status ON trips(status);
CREATE INDEX IF NOT EXISTS idx_assignments_status ON assignments(status);
CREATE INDEX IF NOT EXISTS idx_preconditioning_jobs_site_id ON preconditioning_jobs(site_id);
CREATE INDEX IF NOT EXISTS idx_preconditioning_jobs_start_at ON preconditioning_jobs(start_at);
CREATE INDEX IF NOT EXISTS idx_preconditioning_jobs_status ON preconditioning_jobs(status);

-- Create updated_at trigger function
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Create triggers for updated_at
CREATE TRIGGER update_chargers_updated_at BEFORE UPDATE ON chargers FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_connectors_updated_at BEFORE UPDATE ON connectors FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_transactions_updated_at BEFORE UPDATE ON transactions FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_charging_profiles_updated_at BEFORE UPDATE ON charging_profiles FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_configuration_keys_updated_at BEFORE UPDATE ON configuration_keys FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_sites_updated_at BEFORE UPDATE ON sites FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_trips_updated_at BEFORE UPDATE ON trips FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_assignments_updated_at BEFORE UPDATE ON assignments FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_preconditioning_jobs_updated_at BEFORE UPDATE ON preconditioning_jobs FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- No default demo data - system will be populated with real OCPP chargers
