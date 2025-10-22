/**
 * Quick test script for Prisma ORM integration
 */

import prismaService from './database/PrismaService.js';

async function testPrisma() {
  console.log('🔍 Testing Prisma Connection...\n');

  try {
    // Test 1: Connect
    console.log('1️⃣ Testing connection...');
    await prismaService.connect();
    console.log('✅ Connection successful\n');

    // Test 2: Health check
    console.log('2️⃣ Testing health check...');
    const isHealthy = await prismaService.healthCheck();
    console.log(`✅ Health check: ${isHealthy ? 'PASS' : 'FAIL'}\n`);

    // Test 3: Get chargers
    console.log('3️⃣ Fetching chargers...');
    const chargers = await prismaService.client.charger.findMany({
      take: 5,
    });
    console.log(`✅ Found ${chargers.length} chargers`);
    chargers.forEach(c => {
      console.log(`   - ${c.id}: ${c.vendor} ${c.model} (${c.status})`);
    });
    console.log('');

    // Test 4: Get active transactions
    console.log('4️⃣ Fetching active transactions...');
    const transactions = await prismaService.getActiveTransactions();
    console.log(`✅ Found ${transactions.length} active transactions`);
    transactions.forEach(t => {
      console.log(`   - ${t.chargerId}: ${t.currentMeterValue} kWh, ${t.power} kW`);
    });
    console.log('');

    // Test 5: Get sessions with pagination
    console.log('5️⃣ Fetching sessions...');
    const sessionData = await prismaService.getSessions(1, 10);
    console.log(`✅ Found ${sessionData.total} total sessions (showing page 1)`);
    console.log(`   Pages: ${sessionData.totalPages}\n`);

    // Test 6: Get site data
    console.log('6️⃣ Fetching site data...');
    const site = await prismaService.getSiteWithConnectors();
    if (site) {
      console.log(`✅ Site: ${site.name}`);
      console.log(`   Address: ${site.address || 'N/A'}`);
      console.log(`   Connectors: ${site.siteConnectors?.length || 0}\n`);
    } else {
      console.log('⚠️  No site found\n');
    }

    // Test 7: Get charger statistics
    if (chargers.length > 0) {
      console.log('7️⃣ Fetching charger statistics...');
      const stats = await prismaService.getChargerStatistics(chargers[0].id);
      console.log(`✅ Statistics for ${chargers[0].id}:`);
      console.log(`   Total sessions (30 days): ${stats.totalSessions}`);
      console.log(`   Total energy: ${Number(stats.totalEnergy).toFixed(2)} kWh`);
      console.log(`   Avg session time: ${Number(stats.averageSessionTimeHours).toFixed(2)} hours\n`);
    }

    console.log('🎉 All tests passed!\n');

  } catch (error) {
    console.error('❌ Test failed:', error.message);
    console.error(error.stack);
  } finally {
    await prismaService.disconnect();
    console.log('👋 Disconnected from database');
  }
}

// Run tests
testPrisma().catch(console.error);


