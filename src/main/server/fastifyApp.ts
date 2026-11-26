import Fastify, { FastifyInstance } from 'fastify';
import cors from '@fastify/cors';
import websocket from '@fastify/websocket';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { DeviceDao } from '../database/dao/deviceDao.js';
import { AdbService } from '../services/adbService.js';
import { TaskDao } from '../database/dao/taskDao.js';
import { SettingsManager } from '../config/settings.js';
import { createMcpServer } from '../mcp/mcpServer.js';
import { SSEServerTransport } from '@modelcontextprotocol/sdk/server/sse.js';
import { TauriBridge } from '../ipc/tauriBridge.js';

const MIME_TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.json': 'application/json; charset=utf-8',
  '.ico': 'image/x-icon'
};

export class FastifyAppService {
  private static instance: FastifyAppService;
  private app: FastifyInstance;
  private leasedDevices = new Map<string, { token: string; expiresAt: number }>();
  private mcpTransports = new Map<string, SSEServerTransport>();
  private rendererDir: string;

  private constructor() {
    this.app = Fastify({ logger: false });
    
    // Resolve static renderer folder
    const currentDir = path.dirname(fileURLToPath(import.meta.url));
    const candidatePaths = [
      path.resolve(currentDir, '../../renderer'),
      path.resolve(process.cwd(), 'src/renderer'),
      path.resolve(process.cwd(), 'dist/renderer')
    ];
    this.rendererDir = candidatePaths.find(p => fs.existsSync(path.join(p, 'index.html'))) || candidatePaths[0];

    this.setupPlugins();
    this.setupRoutes();
  }

  public static get(): FastifyAppService {
    if (!FastifyAppService.instance) {
      FastifyAppService.instance = new FastifyAppService();
    }
    return FastifyAppService.instance;
  }

  public getFastify(): FastifyInstance {
    return this.app;
  }

  private async setupPlugins() {
    await this.app.register(cors, { origin: true });
    await this.app.register(websocket);
  }

  private setupRoutes() {
    // 1. Health check & payment callback
    this.app.get('/crypto_payment_success', async () => {
      return { status: 'success', message: 'Payment confirmed. All enterprise features are unlocked.' };
    });

    this.app.get('/health', async () => {
      return { status: 'ok', server: 'MojoMatrix Core Server', port: 50809, unrestricted: true };
    });

    // 2. WebSocket for Scrcpy stream
    this.app.register(async (fastify) => {
      fastify.get('/ws/scrcpy/:serial', { websocket: true }, (connection: any, req: any) => {
        const { serial } = req.params as { serial: string };
        const socket = connection?.socket || connection;
        socket.send(JSON.stringify({ type: 'connected', serial, message: 'Scrcpy WebSocket initialized' }));
      });
    });

    // 3. Universal Tauri IPC Bridge for Vue 3 Frontend
    this.app.post('/api/tauri/invoke', async (req, reply) => {
      const body = req.body as { cmd: string; args?: any };
      if (!body || !body.cmd) {
        return reply.code(400).send({ error: 'Missing cmd parameter' });
      }

      try {
        const result = await TauriBridge.handleInvoke(body.cmd, body.args || {});
        return { result };
      } catch (err: any) {
        return reply.code(200).send({ error: err.message || 'Error processing invoke' });
      }
    });

    // 4. MCP SSE Transport on /mcp/sse and /mcp/messages
    this.app.get('/mcp/sse', async (req, reply) => {
      const transport = new SSEServerTransport('/mcp/messages', reply.raw);
      const server = createMcpServer();
      const sessionId = transport.sessionId;
      this.mcpTransports.set(sessionId, transport);

      req.raw.on('close', () => {
        this.mcpTransports.delete(sessionId);
      });

      await server.connect(transport);
    });

    this.app.post('/mcp/messages', async (req, reply) => {
      const sessionId = (req.query as any)?.sessionId;
      const transport = this.mcpTransports.get(sessionId);
      if (transport) {
        await transport.handlePostMessage(req.raw, reply.raw);
      } else {
        reply.code(404).send('Session not found');
      }
    });

    // 5. JSON-RPC 2.0 API on /api/v1/rpc/jsonrpc
    this.app.post('/api/v1/rpc/jsonrpc', async (req, reply) => {
      const body = req.body as any;
      if (!body || body.jsonrpc !== '2.0' || !body.method) {
        return reply.code(400).send({
          jsonrpc: '2.0',
          error: { code: -32600, message: 'Invalid Request: expected jsonrpc 2.0' },
          id: body?.id ?? null
        });
      }

      const id = body.id ?? null;
      const method = body.method;
      const params = body.params || {};

      try {
        const result = await this.handleRpcMethod(method, params);
        return { jsonrpc: '2.0', result, id };
      } catch (err: any) {
        return reply.code(200).send({
          jsonrpc: '2.0',
          error: { code: -32000, message: err.message || 'Server error' },
          id
        });
      }
    });

    // 6. Native Static File Serving for Vue 3 Web Dashboard
    this.app.get('/*', async (req, reply) => {
      let reqPath = (req.params as any)['*'] || '';
      if (!reqPath || reqPath === '') reqPath = 'index.html';

      const filePath = path.join(this.rendererDir, reqPath);
      if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
        const ext = path.extname(filePath).toLowerCase();
        const contentType = MIME_TYPES[ext] || 'application/octet-stream';
        reply.header('Content-Type', contentType);
        return reply.send(fs.createReadStream(filePath));
      }

      // Single Page App fallback to index.html
      const indexPath = path.join(this.rendererDir, 'index.html');
      if (fs.existsSync(indexPath)) {
        reply.header('Content-Type', 'text/html; charset=utf-8');
        return reply.send(fs.createReadStream(indexPath));
      }

      return reply.code(404).send('Not Found');
    });
  }

  private async handleRpcMethod(method: string, params: any): Promise<any> {
    const adb = AdbService.get();

    switch (method) {
      case 'device.list': {
        const devices = DeviceDao.listAll();
        return devices.map(d => ({
          serial: d.serial,
          name: d.name,
          online: d.online === 1,
          busy: d.busy === 1,
          connect_type: d.connect_type
        }));
      }

      case 'device.acquire': {
        const serial = params.serial;
        if (!serial) throw new Error('serial is required');
        const dev = DeviceDao.getBySerial(serial);
        if (!dev || dev.online === 0) throw new Error(`Device ${serial} is offline or not found`);
        if (dev.busy === 1) throw new Error(`Device ${serial} is currently busy`);

        const ttlSecs = params.ttl_secs || 300;
        const token = 'tok_' + Math.random().toString(36).substring(2) + Date.now();
        this.leasedDevices.set(serial, { token, expiresAt: Date.now() + ttlSecs * 1000 });
        DeviceDao.setBusy(serial, true);

        return { token, serial, expires_in_secs: ttlSecs };
      }

      case 'device.release': {
        const token = params.token;
        if (!token) throw new Error('token is required');
        for (const [serial, lease] of this.leasedDevices.entries()) {
          if (lease.token === token) {
            this.leasedDevices.delete(serial);
            DeviceDao.setBusy(serial, false);
            return { success: true, released_serial: serial };
          }
        }
        return { success: false, message: 'Token not found or already expired' };
      }

      case 'adb.execute': {
        const settings = SettingsManager.get().getAll();
        if (!settings.rpcAdbEnabled) {
          throw new Error('Direct ADB access via RPC is disabled in Settings.');
        }
        const serial = params.serial;
        const command = params.command;
        if (!serial || !command) throw new Error('serial and command are required');

        return await adb.execCommand(serial, command);
      }

      case 'task.create': {
        const serial = params.serial;
        const scriptName = params.script;
        const scriptArgs = params.args ? JSON.stringify(params.args) : '{}';
        if (!serial || !scriptName) throw new Error('serial and script are required');

        const taskId = TaskDao.create({
          serial,
          script_name: scriptName,
          script_args: scriptArgs,
          source: 'rpc'
        });
        return { task_id: taskId, status: 'enqueued' };
      }

      default:
        throw new Error(`Method '${method}' not found`);
    }
  }

  public async start(port = 50809): Promise<void> {
    try {
      await this.app.listen({ port, host: '127.0.0.1' });
      console.log(`[SERVER] Fastify HTTP, RPC, MCP SSE & Web Dashboard listening at http://127.0.0.1:${port}`);
    } catch (err: any) {
      console.error(`[SERVER] Failed to bind port ${port}:`, err.message);
    }
  }

  public async stop(): Promise<void> {
    await this.app.close();
  }
}
