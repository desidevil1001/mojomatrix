import { SettingsManager } from './config/settings.js';
import { DatabaseService } from './database/db.js';
import { AdbService } from './services/adbService.js';
import { TaskEngine } from './services/taskEngine.js';
import { FastifyAppService } from './server/fastifyApp.js';
import { ScrcpyStreamServer } from './server/scrcpyServer.js';

export async function bootstrap() {
  console.log(`
  ==============================================================
   __  __       _       __  __       _        _      
  |  \\/  | ___ (_) ___ |  \\/  | __ _| |_ _ __(_)_  __
  | |\\/| |/ _ \\| |/ _ \\| |\\/| |/ _\` | __| '__| \\ \\/ /
  | |  | | (_) | | (_) | |  | | (_| | |_| |  | |>  < 
  |_|  |_|\\___// |\\___/|_|  |_|\\__,_|\\__|_|  |_/_/\\_\\
             |__/                                    
    MojoMatrix — Unrestricted Matrix Automation Platform
    Permanent License: COMMUNITY-UNLIMITED
    Dual-Transport MCP: Active (Stdio & SSE)
  ==============================================================
  `);

  // 1. Settings & Storage
  const settings = SettingsManager.get().getAll();
  console.log('[CONFIG] Settings loaded. Data directory:', settings.workDir);

  // 2. Database & Migrations
  const db = DatabaseService.get();
  console.log('[DATABASE] SQLite WAL database initialized with 27 entity tables.');

  // 3. Android Hardware Supervision
  const adb = AdbService.get();
  console.log('[ADB] Android Debug Bridge supervision loop started (2s interval).');

  // 4. Task Execution Engine
  const taskEngine = TaskEngine.get();
  console.log('[TASKS] Background TaskEngine worker initialized.');

  // 5. Local Server, JSON-RPC & MCP SSE on port 50809
  const server = FastifyAppService.get();
  await server.start(50809);

  // 6. Dedicated High-Performance Scrcpy WebSocket Streamer on port 50810
  const scrcpyServer = new ScrcpyStreamServer();
  scrcpyServer.start(50810);

  console.log(`
  --------------------------------------------------------------
  [READY] Local Core Server:   http://127.0.0.1:50809
  [READY] JSON-RPC 2.0 API:    http://127.0.0.1:50809/api/v1/rpc/jsonrpc
  [READY] MCP SSE Endpoint:    http://127.0.0.1:50809/mcp/sse
  [READY] Scrcpy WebSockets:   ws://127.0.0.1:50809/ws/scrcpy/:serial
  [READY] Headless MCP CLI:    mojomatrix-mcp (or npm run mcp)
  --------------------------------------------------------------
  `);
}

// Auto-run if executed directly
if (import.meta.url === `file://${process.argv[1]?.replace(/\\/g, '/')}` || process.argv[1]?.endsWith('index.js') || process.argv[1]?.endsWith('index.ts')) {
  bootstrap().catch((err) => {
    console.error('[FATAL] Failed to start MojoMatrix:', err);
    process.exit(1);
  });
}
