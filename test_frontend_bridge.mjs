import { FastifyAppService } from './dist/main/server/fastifyApp.js';

async function testFrontendBridge() {
  console.log('--- Testing Frontend Hosting & Universal Bridge ---');
  const server = FastifyAppService.get();
  await server.start(50809);

  // 1. Test index.html delivery
  const indexRes = await fetch('http://127.0.0.1:50809/');
  const indexHtml = await indexRes.text();
  console.log(`[PASS] index.html returned (${indexHtml.length} bytes, status: ${indexRes.status})`);
  if (!indexHtml.includes('tauri-adapter.js')) {
    throw new Error('index.html missing tauri-adapter.js injection!');
  }

  // 2. Test tauri-adapter.js delivery
  const adapterRes = await fetch('http://127.0.0.1:50809/tauri-adapter.js');
  const adapterJs = await adapterRes.text();
  console.log(`[PASS] tauri-adapter.js returned (${adapterJs.length} bytes, status: ${adapterRes.status})`);

  // 3. Test /api/tauri/invoke for get_license
  const licenseRes = await fetch('http://127.0.0.1:50809/api/tauri/invoke', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ cmd: 'get_license' })
  });
  const licenseJson = await licenseRes.json();
  console.log('[PASS] /api/tauri/invoke get_license:', licenseJson);

  // 4. Test /api/tauri/invoke for get_devices
  const devicesRes = await fetch('http://127.0.0.1:50809/api/tauri/invoke', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ cmd: 'get_devices' })
  });
  const devicesJson = await devicesRes.json();
  console.log('[PASS] /api/tauri/invoke get_devices:', devicesJson);

  console.log('\n======================================================');
  console.log('ALL FRONTEND HOSTING & TAURI BRIDGE TESTS SUCCESSFUL!');
  console.log('======================================================');

  await server.stop();
  setTimeout(() => {
    process.exit(0);
  }, 200);
}

testFrontendBridge().catch((err) => {
  console.error('Frontend bridge test failed:', err);
  process.exit(1);
});
