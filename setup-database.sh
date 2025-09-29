#!/bin/bash

# Database Setup Script for VoltPilot OCPP System
# Based on CitrineOS Core architecture

set -e

echo "🚀 Setting up VoltPilot Database..."

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Database configuration
DB_HOST=${DB_HOST:-localhost}
DB_PORT=${DB_PORT:-5432}
DB_NAME=${DB_NAME:-voltpilot}
DB_USER=${DB_USER:-postgres}
DB_PASSWORD=${DB_PASSWORD:-password}

echo -e "${YELLOW}📊 Database Configuration:${NC}"
echo "  Host: $DB_HOST"
echo "  Port: $DB_PORT"
echo "  Database: $DB_NAME"
echo "  User: $DB_USER"
echo ""

# Check if PostgreSQL is running
echo -e "${YELLOW}🔍 Checking PostgreSQL connection...${NC}"
if ! pg_isready -h $DB_HOST -p $DB_PORT -U $DB_USER; then
    echo -e "${RED}❌ PostgreSQL is not running or not accessible${NC}"
    echo "Please start PostgreSQL or check your connection settings"
    exit 1
fi

echo -e "${GREEN}✅ PostgreSQL is running${NC}"

# Create database if it doesn't exist
echo -e "${YELLOW}📦 Creating database if it doesn't exist...${NC}"
PGPASSWORD=$DB_PASSWORD psql -h $DB_HOST -p $DB_PORT -U $DB_USER -d postgres -c "CREATE DATABASE $DB_NAME;" 2>/dev/null || echo "Database already exists"

# Run schema creation
echo -e "${YELLOW}🏗️  Creating database schema...${NC}"
PGPASSWORD=$DB_PASSWORD psql -h $DB_HOST -p $DB_PORT -U $DB_USER -d $DB_NAME -f backend/database/schema.sql

echo -e "${GREEN}✅ Database schema created successfully${NC}"

# Insert initial data
echo -e "${YELLOW}📝 Inserting initial data...${NC}"
PGPASSWORD=$DB_PASSWORD psql -h $DB_HOST -p $DB_PORT -U $DB_USER -d $DB_NAME -c "
-- Insert default sites
INSERT INTO sites (id, name, location, address, total_connectors, total_power, status) VALUES
    (uuid_generate_v4(), 'Ängelholm', 'Ängelholm, Sweden', 'Storgatan 1, 262 32 Ängelholm', 6, 750, 'Active'),
    (uuid_generate_v4(), 'Farhult', 'Farhult, Sweden', 'Havsvägen 15, 262 32 Farhult', 4, 500, 'Active'),
    (uuid_generate_v4(), 'Höganäs', 'Höganäs, Sweden', 'Kullagatan 8, 263 30 Höganäs', 8, 1000, 'Active')
ON CONFLICT DO NOTHING;

-- Insert default mock chargers
INSERT INTO chargers (id, vendor, model, serial_number, firmware_version, status, error_code) VALUES
    ('CP001', 'ABB', 'Terra AC', 'ABB001', '1.2.3', 'Available', 'NoError'),
    ('CP002', 'Schneider Electric', 'EVLink DC', 'SE002', '2.1.0', 'Available', 'NoError'),
    ('CP003', 'Delta Electronics', 'AC Max', 'DE003', '1.5.2', 'Available', 'NoError')
ON CONFLICT (id) DO UPDATE SET
    vendor = EXCLUDED.vendor,
    model = EXCLUDED.model,
    serial_number = EXCLUDED.serial_number,
    firmware_version = EXCLUDED.firmware_version,
    status = EXCLUDED.status,
    error_code = EXCLUDED.error_code,
    updated_at = CURRENT_TIMESTAMP;

-- Insert default connectors
INSERT INTO connectors (charger_id, connector_number, status, error_code) VALUES
    ('CP001', 1, 'Available', 'NoError'),
    ('CP002', 1, 'Available', 'NoError'),
    ('CP003', 1, 'Available', 'NoError')
ON CONFLICT (charger_id, connector_number) DO UPDATE SET
    status = EXCLUDED.status,
    error_code = EXCLUDED.error_code,
    updated_at = CURRENT_TIMESTAMP;
"

echo -e "${GREEN}✅ Initial data inserted successfully${NC}"

# Verify setup
echo -e "${YELLOW}🔍 Verifying database setup...${NC}"
PGPASSWORD=$DB_PASSWORD psql -h $DB_HOST -p $DB_PORT -U $DB_USER -d $DB_NAME -c "
SELECT 
    'Chargers' as table_name, COUNT(*) as count FROM chargers
UNION ALL
SELECT 
    'Connectors' as table_name, COUNT(*) as count FROM connectors
UNION ALL
SELECT 
    'Sites' as table_name, COUNT(*) as count FROM sites;
"

echo -e "${GREEN}🎉 Database setup completed successfully!${NC}"
echo ""
echo -e "${YELLOW}📋 Next steps:${NC}"
echo "1. Start the backend server: cd backend && npm start"
echo "2. Start the frontend: cd frontend && npm run dev"
echo "3. Or use Docker: docker-compose up -d"
echo ""
echo -e "${YELLOW}🔗 Database connection string:${NC}"
echo "postgresql://$DB_USER:$DB_PASSWORD@$DB_HOST:$DB_PORT/$DB_NAME"

