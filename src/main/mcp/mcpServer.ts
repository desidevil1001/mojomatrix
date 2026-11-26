import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { CallToolRequestSchema, ListToolsRequestSchema } from '@modelcontextprotocol/sdk/types.js';
import { DeviceDao } from '../database/dao/deviceDao.js';
import { AdbService } from '../services/adbService.js';
import { TaskDao } from '../database/dao/taskDao.js';
import { TaskEngine } from '../services/taskEngine.js';
import { AccountDao } from '../database/dao/accountDao.js';
import { MarketingDao } from '../database/dao/marketingDao.js';
import { ProxyService } from '../services/proxyService.js';
import { LicenseBypassService } from '../services/licenseBypass.js';

export function createMcpServer(): Server {
  const server = new Server(
    {
      name: 'mojomatrix-mcp',
      version: '1.0.0'
    },
    {
      capabilities: {
        tools: {}
      }
    }
  );

  // 1. Tool Definitions
  server.setRequestHandler(ListToolsRequestSchema, async () => {
    return {
      tools: [
        {
          name: 'mojomatrix_list_devices',
          description: 'List all physical and cloud Android devices in the matrix with connection and busy status.',
          inputSchema: {
            type: 'object',
            properties: {
              only_online: { type: 'boolean', description: 'Filter only online devices' }
            }
          }
        },
        {
          name: 'mojomatrix_device_action',
          description: 'Perform hardware interaction on an Android device (wake, sleep, tap, swipe, keyevent).',
          inputSchema: {
            type: 'object',
            properties: {
              serial: { type: 'string', description: 'Device serial number' },
              action: { type: 'string', enum: ['wake', 'sleep', 'tap', 'swipe', 'keyevent'], description: 'Action type' },
              x: { type: 'number', description: 'X coordinate for tap/swipe' },
              y: { type: 'number', description: 'Y coordinate for tap/swipe' },
              x2: { type: 'number', description: 'End X coordinate for swipe' },
              y2: { type: 'number', description: 'End Y coordinate for swipe' },
              duration_ms: { type: 'number', description: 'Duration in ms for swipe' },
              keycode: { type: 'number', description: 'Android keycode for keyevent' }
            },
            required: ['serial', 'action']
          }
        },
        {
          name: 'mojomatrix_adb_exec',
          description: 'Execute an arbitrary ADB shell command on an Android device.',
          inputSchema: {
            type: 'object',
            properties: {
              serial: { type: 'string', description: 'Device serial number' },
              command: { type: 'string', description: 'Shell command to execute' }
            },
            required: ['serial', 'command']
          }
        },
        {
          name: 'mojomatrix_start_app',
          description: 'Launch TikTok, Instagram, or an arbitrary application on an Android device.',
          inputSchema: {
            type: 'object',
            properties: {
              serial: { type: 'string', description: 'Device serial number' },
              app: { type: 'string', enum: ['tiktok', 'instagram', 'custom'], description: 'App to launch' },
              package_name: { type: 'string', description: 'Package name if app is custom' }
            },
            required: ['serial', 'app']
          }
        },
        {
          name: 'mojomatrix_stop_app',
          description: 'Force stop an application on an Android device.',
          inputSchema: {
            type: 'object',
            properties: {
              serial: { type: 'string', description: 'Device serial number' },
              package_name: { type: 'string', description: 'Target package name to terminate' }
            },
            required: ['serial', 'package_name']
          }
        },
        {
          name: 'mojomatrix_list_accounts',
          description: 'List all managed TikTok accounts with bound devices and login status.',
          inputSchema: {
            type: 'object',
            properties: {
              device_serial: { type: 'string', description: 'Filter by device serial' },
              limit: { type: 'number', description: 'Max records to return' }
            }
          }
        },
        {
          name: 'mojomatrix_bind_account',
          description: 'Bind a TikTok account to a specific physical Android device.',
          inputSchema: {
            type: 'object',
            properties: {
              account_id: { type: 'number', description: 'Account ID' },
              serial: { type: 'string', description: 'Device serial number' }
            },
            required: ['account_id', 'serial']
          }
        },
        {
          name: 'mojomatrix_create_task',
          description: 'Enqueue an automation task (warmup, super_marketing, custom) on a device.',
          inputSchema: {
            type: 'object',
            properties: {
              serial: { type: 'string', description: 'Target device serial' },
              script_name: { type: 'string', description: 'Script identifier: account_warmup, super_marketing, etc.' },
              script_args: { type: 'object', description: 'Arguments for the script' }
            },
            required: ['serial', 'script_name']
          }
        },
        {
          name: 'mojomatrix_get_task_status',
          description: 'Check task progress, state, remarks, and streamed execution logs.',
          inputSchema: {
            type: 'object',
            properties: {
              task_id: { type: 'number', description: 'Task ID' },
              include_logs: { type: 'boolean', description: 'Include execution log chunks' }
            },
            required: ['task_id']
          }
        },
        {
          name: 'mojomatrix_retry_tasks',
          description: 'Retry failed automation tasks.',
          inputSchema: {
            type: 'object',
            properties: {
              retry_all_failed: { type: 'boolean', description: 'Reset all failed tasks to pending' }
            }
          }
        },
        {
          name: 'mojomatrix_cancel_task',
          description: 'Abort an actively running automation task.',
          inputSchema: {
            type: 'object',
            properties: {
              task_id: { type: 'number', description: 'Task ID to cancel' }
            },
            required: ['task_id']
          }
        },
        {
          name: 'mojomatrix_marketing_dataset',
          description: 'Create or import target leads (usernames, hashtags) into a super marketing dataset.',
          inputSchema: {
            type: 'object',
            properties: {
              action: { type: 'string', enum: ['create', 'import', 'stats'], description: 'Operation' },
              data_type: { type: 'string', description: 'Data type: usernames, urls, etc.' },
              label: { type: 'string', description: 'Dataset label' },
              dataset_id: { type: 'number', description: 'Dataset ID for import or stats' },
              values: { type: 'array', items: { type: 'string' }, description: 'Target values to import' }
            },
            required: ['action']
          }
        },
        {
          name: 'mojomatrix_rotate_proxy',
          description: 'Trigger immediate 4G/5G mobile IP proxy rotation for a target device.',
          inputSchema: {
            type: 'object',
            properties: {
              serial: { type: 'string', description: 'Device serial number' }
            },
            required: ['serial']
          }
        },
        {
          name: 'mojomatrix_call',
          description: 'Universal dispatcher: Call any underlying MojoMatrix command by name.',
          inputSchema: {
            type: 'object',
            properties: {
              command: { type: 'string', description: 'Exact command name' },
              params: { type: 'object', description: 'Command parameters' }
            },
            required: ['command']
          }
        }
      ]
    };
  });

  // 2. Tool Execution Handlers
  server.setRequestHandler(CallToolRequestSchema, async (request) => {
    const { name, arguments: args } = request.params;
    const adb = AdbService.get();

    try {
      switch (name) {
        case 'mojomatrix_list_devices': {
          const onlyOnline = !!args?.only_online;
          const devices = onlyOnline ? DeviceDao.listOnline() : DeviceDao.listAll();
          return {
            content: [{ type: 'text', text: JSON.stringify(devices, null, 2) }]
          };
        }

        case 'mojomatrix_device_action': {
          const serial = String(args?.serial);
          const action = String(args?.action);
          if (action === 'wake') await adb.wake(serial);
          else if (action === 'sleep') await adb.sleep(serial);
          else if (action === 'tap') await adb.tap(serial, Number(args?.x), Number(args?.y));
          else if (action === 'swipe') await adb.swipe(serial, Number(args?.x), Number(args?.y), Number(args?.x2), Number(args?.y2), Number(args?.duration_ms || 300));
          else if (action === 'keyevent') await adb.keyevent(serial, Number(args?.keycode));
          return { content: [{ type: 'text', text: `Action ${action} executed successfully on ${serial}.` }] };
        }

        case 'mojomatrix_adb_exec': {
          const serial = String(args?.serial);
          const command = String(args?.command);
          const res = await adb.execCommand(serial, command);
          return { content: [{ type: 'text', text: JSON.stringify(res, null, 2) }] };
        }

        case 'mojomatrix_start_app': {
          const serial = String(args?.serial);
          const app = String(args?.app);
          const pkg = app === 'tiktok' ? 'com.zhiliaoapp.musically' : app === 'instagram' ? 'com.instagram.android' : String(args?.package_name);
          await adb.startApp(serial, pkg);
          return { content: [{ type: 'text', text: `App ${pkg} launched on ${serial}.` }] };
        }

        case 'mojomatrix_stop_app': {
          const serial = String(args?.serial);
          const pkg = String(args?.package_name);
          await adb.stopApp(serial, pkg);
          return { content: [{ type: 'text', text: `App ${pkg} terminated on ${serial}.` }] };
        }

        case 'mojomatrix_list_accounts': {
          const accounts = args?.device_serial ? AccountDao.getByDevice(String(args.device_serial)) : AccountDao.listAll(Number(args?.limit || 100));
          return { content: [{ type: 'text', text: JSON.stringify(accounts, null, 2) }] };
        }

        case 'mojomatrix_bind_account': {
          AccountDao.bindDevice(Number(args?.account_id), String(args?.serial));
          return { content: [{ type: 'text', text: `Account ${args?.account_id} bound to device ${args?.serial}.` }] };
        }

        case 'mojomatrix_create_task': {
          const taskId = TaskDao.create({
            serial: String(args?.serial),
            script_name: String(args?.script_name),
            script_args: args?.script_args ? JSON.stringify(args.script_args) : '{}',
            source: 'mcp'
          });
          return { content: [{ type: 'text', text: `Task created with ID ${taskId}.` }] };
        }

        case 'mojomatrix_get_task_status': {
          const taskId = Number(args?.task_id);
          const task = TaskDao.getById(taskId);
          if (!task) throw new Error(`Task ${taskId} not found`);
          const logs = args?.include_logs ? TaskDao.getLogs(taskId) : undefined;
          return { content: [{ type: 'text', text: JSON.stringify({ ...task, logs }, null, 2) }] };
        }

        case 'mojomatrix_retry_tasks': {
          const count = TaskDao.retryAllFailed();
          return { content: [{ type: 'text', text: `Successfully reset ${count} failed tasks to pending.` }] };
        }

        case 'mojomatrix_cancel_task': {
          const cancelled = TaskEngine.get().cancelTask(Number(args?.task_id));
          return { content: [{ type: 'text', text: cancelled ? 'Task cancelled.' : 'Task was not actively running.' }] };
        }

        case 'mojomatrix_marketing_dataset': {
          const action = String(args?.action);
          if (action === 'create') {
            const id = MarketingDao.createDataset(String(args?.data_type || 'usernames'), 'round_robin', args?.label ? String(args.label) : undefined);
            return { content: [{ type: 'text', text: `Dataset created with ID ${id}.` }] };
          } else if (action === 'import') {
            const values = Array.isArray(args?.values) ? args.values.map(String) : [];
            const count = MarketingDao.importEntries(Number(args?.dataset_id), values);
            return { content: [{ type: 'text', text: `Imported ${count} entries into dataset ${args?.dataset_id}.` }] };
          } else if (action === 'stats') {
            const stats = MarketingDao.getStats(Number(args?.dataset_id));
            return { content: [{ type: 'text', text: JSON.stringify(stats, null, 2) }] };
          }
          throw new Error(`Unknown marketing action: ${action}`);
        }

        case 'mojomatrix_rotate_proxy': {
          const res = await ProxyService.rotateProxy(String(args?.serial));
          return { content: [{ type: 'text', text: JSON.stringify(res, null, 2) }] };
        }

        case 'mojomatrix_call': {
          const cmd = String(args?.command);
          if (cmd === 'get_license' || cmd === 'get_cached_license') {
            return { content: [{ type: 'text', text: JSON.stringify(LicenseBypassService.getLicenseInfo(), null, 2) }] };
          }
          if (cmd === 'get_machine_id_info') {
            return { content: [{ type: 'text', text: JSON.stringify(LicenseBypassService.getMachineIdInfo(), null, 2) }] };
          }
          return { content: [{ type: 'text', text: `Command ${cmd} handled by fallback.` }] };
        }

        default:
          throw new Error(`Tool ${name} not found`);
      }
    } catch (err: any) {
      return {
        content: [{ type: 'text', text: `Error: ${err.message}` }],
        isError: true
      };
    }
  });

  return server;
}
