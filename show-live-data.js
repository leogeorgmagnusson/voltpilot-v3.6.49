const { Client } = require('pg');

const client = new Client({
  host: 'localhost',
  port: 5433,
  database: 'voltpilot',
  user: 'postgres',
  password: 'password'
});

async function createLiveSessions() {
  try {
    await client.connect();
    console.log('✅ Connected to database');
    
    // Insert 3 active charging sessions
    const result = await client.query(`
      INSERT INTO transactions (transaction_id, charger_id, connector_id, id_tag, start_time, meter_start, status, power) 
      VALUES 
        ('TXN-LIVE-001', 'SIM-001', 1, 'LIVE-TAG-001', NOW(), 0, 'Active', 25.5),
        ('TXN-LIVE-002', 'SIM-002', 1, 'LIVE-TAG-002', NOW(), 0, 'Active', 18.7),
        ('TXN-LIVE-003', 'SIM-003', 1, 'LIVE-TAG-003', NOW(), 0, 'Active', 22.3)
      ON CONFLICT DO NOTHING
    `);
    
    console.log(`✅ Created ${result.rowCount} active charging sessions`);
    
    // Show current active sessions
    const sessions = await client.query(`
      SELECT charger_id, power, status 
      FROM transactions 
      WHERE status = 'Active' AND end_time IS NULL
    `);
    
    console.log('📊 Current Active Sessions:');
    sessions.rows.forEach(session => {
      console.log(`  - ${session.charger_id}: ${session.power} kW (${session.status})`);
    });
    
    const totalPower = sessions.rows.reduce((sum, session) => sum + parseFloat(session.power), 0);
    console.log(`⚡ Total Power: ${totalPower.toFixed(1)} kW`);
    console.log(`🔌 Active Sessions: ${sessions.rows.length}/7`);
    
  } catch (error) {
    console.error('❌ Error:', error.message);
  } finally {
    await client.end();
  }
}

createLiveSessions();
