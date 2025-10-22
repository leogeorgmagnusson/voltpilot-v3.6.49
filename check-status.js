const { Client } = require('pg');

const client = new Client({
  host: 'localhost',
  port: 5433,
  database: 'voltpilot',
  user: 'postgres',
  password: 'password'
});

async function checkStatus() {
  try {
    await client.connect();
    console.log('✅ Connected to database');
    
    // Check active sessions
    const sessions = await client.query(`
      SELECT charger_id, power, status, start_time
      FROM transactions 
      WHERE status = 'Active' AND end_time IS NULL
    `);
    
    console.log('📊 Current Active Sessions:');
    if (sessions.rows.length === 0) {
      console.log('  - No active sessions');
    } else {
      sessions.rows.forEach(session => {
        console.log(`  - ${session.charger_id}: ${session.power} kW (${session.status}) - Started: ${session.start_time}`);
      });
    }
    
    const totalPower = sessions.rows.reduce((sum, session) => sum + parseFloat(session.power), 0);
    console.log(`⚡ Total Power: ${totalPower.toFixed(1)} kW`);
    console.log(`🔌 Active Sessions: ${sessions.rows.length}/7`);
    
    // Check all chargers
    const chargers = await client.query('SELECT id, vendor, model FROM chargers ORDER BY id');
    console.log('\n🔌 Available Chargers:');
    chargers.rows.forEach(charger => {
      console.log(`  - ${charger.id}: ${charger.vendor} ${charger.model}`);
    });
    
  } catch (error) {
    console.error('❌ Error:', error.message);
  } finally {
    await client.end();
  }
}

checkStatus();
