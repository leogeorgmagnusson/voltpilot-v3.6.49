#!/bin/bash

# VoltPilot OCPP Simulator Startup Script
# Startar flera virtuella laddare mot din CSMS

set -e

echo "🚀 Starting VoltPilot OCPP Simulators..."

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m'

# Configuration
CSMS_URL="ws://localhost:3002/ocpp"
VCP_DIR="./ocpp-virtual-charge-point"
NUM_SIMULATORS=${1:-5}  # Default 5 simulators

echo -e "${BLUE}📊 Configuration:${NC}"
echo "  CSMS URL: $CSMS_URL"
echo "  Number of simulators: $NUM_SIMULATORS"
echo "  VCP Directory: $VCP_DIR"
echo ""

# Check if VCP directory exists
if [ ! -d "$VCP_DIR" ]; then
    echo -e "${RED}❌ VCP directory not found: $VCP_DIR${NC}"
    echo "Please clone the ocpp-virtual-charge-point repository first:"
    echo "git clone https://github.com/solidstudiosh/ocpp-virtual-charge-point"
    exit 1
fi

# Check if CSMS is running
echo -e "${YELLOW}🔍 Checking CSMS connection...${NC}"
if ! curl -s http://localhost:3001/health > /dev/null; then
    echo -e "${RED}❌ CSMS not responding on http://localhost:3001/health${NC}"
    echo "Please start your CSMS first:"
    echo "cd backend && npm start"
    exit 1
fi

echo -e "${GREEN}✅ CSMS is running${NC}"

# Start simulators
echo -e "${YELLOW}🔌 Starting OCPP 2.0.1 simulators...${NC}"

for i in $(seq 1 $NUM_SIMULATORS); do
    CPID=$(printf "SIM-%03d" $i)
    echo -e "${BLUE}  Starting $CPID...${NC}"
    
    cd "$VCP_DIR"
    nohup node index_201.ts --cpid="$CPID" --url="$CSMS_URL/$CPID" --ocpp="2.0.1" > "../logs/vcp-$CPID.log" 2>&1 &
    cd ..
    
    sleep 1  # Small delay between starts
done

echo -e "${GREEN}✅ Started $NUM_SIMULATORS OCPP 2.0.1 simulators${NC}"

# Start a few 1.6 simulators for compatibility testing
echo -e "${YELLOW}🔌 Starting OCPP 1.6 simulators...${NC}"

for i in $(seq 1 2); do
    CPID=$(printf "LEGACY-%03d" $i)
    echo -e "${BLUE}  Starting $CPID...${NC}"
    
    cd "$VCP_DIR"
    nohup node index_16.ts --cpid="$CPID" --url="$CSMS_URL/$CPID" --ocpp="1.6" > "../logs/vcp-$CPID.log" 2>&1 &
    cd ..
    
    sleep 1
done

echo -e "${GREEN}✅ Started 2 OCPP 1.6 simulators${NC}"

# Create logs directory if it doesn't exist
mkdir -p logs

echo ""
echo -e "${GREEN}🎉 All simulators started successfully!${NC}"
echo ""
echo -e "${YELLOW}📋 Monitor your simulators:${NC}"
echo "  • CSMS Dashboard: http://localhost:5173"
echo "  • Logs: tail -f logs/vcp-*.log"
echo "  • Stop all: pkill -f 'node index_.*\.ts'"
echo ""
echo -e "${YELLOW}🔍 Check simulator status:${NC}"
echo "  ps aux | grep 'node index_.*\.ts'"
echo ""
echo -e "${YELLOW}📊 Test scenarios:${NC}"
echo "  • Boot notifications"
echo "  • Authorization requests"
echo "  • Transaction events"
echo "  • Status notifications"
echo "  • Charging profiles"
echo "  • Reconnection handling"



