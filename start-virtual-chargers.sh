#!/bin/bash

# Start Virtual Chargers Script
echo "🚀 Starting OCPP Virtual Chargers..."

# Change to the virtual charge point directory
cd /Users/leomagnusson/Cursor/voltpilot-v3.6.49/ocpp-virtual-charge-point

# Start CP001 (AC Charger)
echo "🔌 Starting CP001 (AC 22kW)..."
npx tsx --env-file=.env.cp001 index_16.ts &
CP001_PID=$!

# Start CP002 (DC Charger)
echo "🔌 Starting CP002 (DC 150kW)..."
npx tsx --env-file=.env.cp002 index_16.ts &
CP002_PID=$!

# Start CP003 (DC Charger)
echo "🔌 Starting CP003 (DC 300kW)..."
npx tsx --env-file=.env.cp003 index_16.ts &
CP003_PID=$!

echo "✅ All virtual chargers started!"
echo "📊 PIDs: CP001=$CP001_PID, CP002=$CP002_PID, CP003=$CP003_PID"
echo ""
echo "🔗 Connect to your backend at: ws://localhost:3001/ocpp/{CP001,CP002,CP003}"
echo "📱 Use the OCPP Chargers tab in Smart Charging to test"
echo ""
echo "Press Ctrl+C to stop all chargers"

# Function to cleanup on exit
cleanup() {
    echo ""
    echo "🛑 Stopping virtual chargers..."
    kill $CP001_PID $CP002_PID $CP003_PID 2>/dev/null
    echo "✅ All chargers stopped"
    exit 0
}

# Set trap to cleanup on script exit
trap cleanup SIGINT SIGTERM

# Wait for all background processes
wait


