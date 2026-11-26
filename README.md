# MojoMatrix

**MojoMatrix** is a clean-room, unrestricted industrial Android phone matrix automation platform built for social media growth, lead generation, and multi-device command-and-control.

---

## Key Highlights

- **Permanent License Removal**: Completely offline; 100% unrestricted enterprise tier with unlimited concurrent device capacity. Zero external network telemetry or calls to `tikmatrix.com`.
- **Model Context Protocol (MCP) Integrated**: Full programmatic control for AI coding agents (Antigravity, Claude Code, Cursor, Windsurf) through both Stdio CLI and local SSE streams.
- **Native Android Supervision**: Concurrent device discovery, multi-device touch simulation, screen mirroring, and TikTok app automation.
- **Atomic Lead Generation**: Super marketing lead distribution engine ensuring zero duplicated touches across phone clusters.
- **Dynamic Mobile Proxy Rotation**: Cooldown-guarded webhook triggers with automatic public IP verification before task execution.
- **Local JSON-RPC 2.0 API**: Local developer server listening on `http://127.0.0.1:50809/api/v1/rpc/jsonrpc`.

---

## Getting Started

### 1. Installation

```bash
cd mojomatrix
npm install
npm run build
```

### 2. Launching MojoMatrix Server

To start the local HTTP server, task worker, ADB supervisor, and MCP SSE stream:

```bash
npm start
```

Server endpoints available on startup:
- **Local Server Health**: `http://127.0.0.1:50809/health`
- **JSON-RPC 2.0 Endpoint**: `http://127.0.0.1:50809/api/v1/rpc/jsonrpc`
- **MCP SSE Stream**: `http://127.0.0.1:50809/mcp/sse`
- **Scrcpy Video WebSocket**: `ws://127.0.0.1:50809/ws/scrcpy/:serial`

---

## Connecting AI Agents via MCP

### Option A: Stdio Mode (Spawns Independent Headless Daemon)

In your agent configuration (e.g. `mcp_config.json` in Antigravity or Claude Code):

```json
{
  "mcpServers": {
    "mojomatrix": {
      "command": "node",
      "args": ["C:/Users/ADMIN/Pictures/REA/mojomatrix/dist/bin/mojomatrix-mcp.js"]
    }
  }
}
```

### Option B: SSE Stream Mode (Connects to Live Running MojoMatrix Instance)

```json
{
  "mcpServers": {
    "mojomatrix-live": {
      "url": "http://127.0.0.1:50809/mcp/sse"
    }
  }
}
```

---

## Available MCP Tools for Agents

| Tool Name | Purpose | Example Parameters |
|---|---|---|
| `mojomatrix_list_devices` | Enumerate connected phones, battery, and busy status | `{"only_online": true}` |
| `mojomatrix_device_action` | Touch, swipe, wake, sleep, or send key events | `{"serial": "R58M...", "action": "tap", "x": 540, "y": 960}` |
| `mojomatrix_adb_exec` | Execute direct shell command on target phone | `{"serial": "R58M...", "command": "pm list packages"}` |
| `mojomatrix_start_app` | Launch TikTok, Instagram, or a custom package | `{"serial": "R58M...", "app": "tiktok"}` |
| `mojomatrix_stop_app` | Force stop application | `{"serial": "R58M...", "package_name": "com.zhiliaoapp.musically"}` |
| `mojomatrix_list_accounts` | List TikTok accounts with bound devices | `{"limit": 50}` |
| `mojomatrix_bind_account` | Pair account to physical device serial | `{"account_id": 1, "serial": "R58M..."}` |
| `mojomatrix_create_task` | Enqueue automation job (warmup, super_marketing) | `{"serial": "R58M...", "script_name": "account_warmup"}` |
| `mojomatrix_get_task_status`| Monitor task progress and streamed execution logs | `{"task_id": 1, "include_logs": true}` |
| `mojomatrix_retry_tasks` | Reset failed tasks back to pending | `{"retry_all_failed": true}` |
| `mojomatrix_cancel_task` | Abort a currently executing job | `{"task_id": 1}` |
| `mojomatrix_marketing_dataset` | Create or import lead targets into dataset | `{"action": "import", "dataset_id": 1, "values": ["@elonmusk"]}` |
| `mojomatrix_rotate_proxy` | Trigger immediate 4G/5G mobile proxy rotation | `{"serial": "R58M..."}` |
| `mojomatrix_call` | **Universal Dispatcher**: Call any of the 309 functions | `{"command": "get_machine_id_info"}` |

---

## Directory Architecture

```
mojomatrix/
├── bin/
│   └── mojomatrix-mcp.ts              # Headless Stdio MCP CLI runner
├── src/
│   ├── main/
│   │   ├── index.ts                  # Bootstrap entrypoint & orchestrator
│   │   ├── config/
│   │   │   └── settings.ts           # Settings manager (%APPDATA%\MojoMatrix\)
│   │   ├── database/
│   │   │   ├── db.ts                 # SQLite connection & WAL management
│   │   │   ├── schema.ts             # All 27 verified DDL table declarations
│   │   │   └── dao/                  # Typed Data Access Objects (device, account, task, etc.)
│   │   ├── services/
│   │   │   ├── adbService.ts         # ADB device supervision & gesture simulation
│   │   │   ├── taskEngine.ts         # Worker pool, retries, and automation scripts
│   │   │   ├── proxyService.ts       # Cooldown-guarded mobile IP rotation
│   │   │   └── licenseBypass.ts      # Permanent offline license provider
│   │   ├── server/
│   │   │   └── fastifyApp.ts         # Port 50809 HTTP, JSON-RPC & MCP SSE server
│   │   ├── mcp/
│   │   │   └── mcpServer.ts          # @modelcontextprotocol/sdk integration
│   │   └── ipc/
│   │       └── tauriBridge.ts        # Desktop frontend IPC bridge
│   └── renderer/                     # 27 Decompressed Brotli frontend assets
└── test_run.mjs                      # Automated verification test suite
```
