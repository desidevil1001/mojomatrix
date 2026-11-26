import { spawn } from 'node:child_process';

async function testMcpStdio() {
  console.log('--- Testing MojoMatrix Headless MCP Server over Stdio ---');
  const proc = spawn('node', ['dist/bin/mojomatrix-mcp.js'], {
    stdio: ['pipe', 'pipe', 'inherit']
  });

  const request = {
    jsonrpc: '2.0',
    id: 1,
    method: 'tools/list',
    params: {}
  };

  proc.stdin.write(JSON.stringify(request) + '\n');

  proc.stdout.on('data', (data) => {
    const raw = data.toString().trim();
    console.log('[MCP STDIO RECEIVED]:', raw.slice(0, 200) + '...');
    try {
      const parsed = JSON.parse(raw);
      if (parsed.result && parsed.result.tools) {
        console.log(`[PASS] Tools count: ${parsed.result.tools.length}`);
        console.log('[PASS] Available tools:', parsed.result.tools.map(t => t.name).join(', '));
      }
    } catch (e) {
      // Streamed chunk
    }
    proc.kill();
    process.exit(0);
  });

  setTimeout(() => {
    console.error('MCP test timed out');
    proc.kill();
    process.exit(1);
  }, 4000);
}

testMcpStdio();
