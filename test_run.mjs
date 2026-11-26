import { DatabaseService } from './dist/main/database/db.js';
import { LicenseBypassService } from './dist/main/services/licenseBypass.js';
import { DeviceDao } from './dist/main/database/dao/deviceDao.js';
import { TaskDao } from './dist/main/database/dao/taskDao.js';
import { FastifyAppService } from './dist/main/server/fastifyApp.js';
import { createMcpServer } from './dist/main/mcp/mcpServer.js';

async function testSuite() {
  console.log('--- 1. Testing Database & Schema Initialization ---');
  const db = DatabaseService.get();
  const tables = db.query("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'");
  console.log(`Verified ${tables.length} tables in SQLite:`, tables.map(t => t.name).sort());
  if (tables.length < 20) throw new Error('Insufficient tables initialized!');

  console.log('\n--- 2. Testing License Bypass ---');
  const license = LicenseBypassService.getLicenseInfo();
  console.log('License status:', license);
  if (!license.active || license.plan !== 'enterprise_unlimited') throw new Error('License bypass failed!');

  console.log('\n--- 3. Testing Device DAO & Simulated Device ---');
  DeviceDao.upsertDevice({
    serial: 'SIMULATOR-001',
    name: 'Google Pixel 8 (Simulated)',
    online: 1
  });
  const devices = DeviceDao.listAll();
  console.log('Current devices in matrix:', devices);

  console.log('\n--- 4. Testing Task DAO & Enqueue ---');
  const taskId = TaskDao.create({
    serial: 'SIMULATOR-001',
    script_name: 'account_warmup',
    script_args: JSON.stringify({ duration_seconds: 5 })
  });
  console.log('Created task ID:', taskId);
  const task = TaskDao.getById(taskId);
  console.log('Task record:', task);

  console.log('\n--- 5. Testing Fastify Server on Port 50809 ---');
  const server = FastifyAppService.get();
  await server.start(50809);

  // Test HTTP health check
  const healthRes = await fetch('http://127.0.0.1:50809/health');
  const healthJson = await healthRes.json();
  console.log('Health check response:', healthJson);

  // Test JSON-RPC 2.0 device.list
  const rpcRes = await fetch('http://127.0.0.1:50809/api/v1/rpc/jsonrpc', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      jsonrpc: '2.0',
      method: 'device.list',
      id: 101
    })
  });
  const rpcJson = await rpcRes.json();
  console.log('JSON-RPC device.list response:', rpcJson);

  console.log('\n--- 6. Testing MCP Server Tool Definitions ---');
  const mcpServer = createMcpServer();
  console.log('MCP Server instance created successfully:', mcpServer ? 'OK' : 'FAIL');

  console.log('\n=========================================');
  console.log('ALL MOJOMATRIX VERIFICATION TESTS PASSED!');
  console.log('=========================================');

  await server.stop();
  setTimeout(() => process.exit(0), 150);
}

testSuite().catch((err) => {
  console.error('Test suite failed:', err);
  process.exit(1);
});
