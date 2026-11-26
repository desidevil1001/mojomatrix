import { FastifyAppService } from './dist/main/server/fastifyApp.js';

async function testAllUiIpc() {
  console.log('--- Testing Comprehensive UI IPC Dispatcher Across All Domains ---');
  const server = FastifyAppService.get();
  await server.start(50809);

  const testCommands = [
    // 1. Licensing & Billing
    { cmd: 'get_license' },
    { cmd: 'get_cached_license' },
    { cmd: 'get_license_concurrency_limit' },
    { cmd: 'get_machine_id_info' },
    { cmd: 'get_payment_activation_status' },
    { cmd: 'get_user_login_info' },
    { cmd: 'activate_license' },
    
    // 2. Devices
    { cmd: 'get_devices' },
    { cmd: 'count_online_device' },
    { cmd: 'diagnose_phone_connection' },
    { cmd: 'clean_duplicate_devices' },

    // 3. Accounts
    { cmd: 'get_accounts_paged', args: { page: 1, pageSize: 10 } },
    { cmd: 'get_account' },
    { cmd: 'count_all_account' },
    { cmd: 'get_all_account_analytics' },

    // 4. Tasks & Automation
    { cmd: 'list_tasks' },
    { cmd: 'list_tasks_paged', args: { page: 1, pageSize: 10 } },
    { cmd: 'list_running_tasks' },
    { cmd: 'count_task_by_status' },

    // 5. Marketing & Materials
    { cmd: 'list_datasets_cmd' },
    { cmd: 'get_materials' },
    { cmd: 'get_material_count' },
    { cmd: 'list_tags' },

    // 6. Groups, Plans, Schedules & Watchers
    { cmd: 'list_groups' },
    { cmd: 'list_plans' },
    { cmd: 'list_schedule_templates_cmd' },
    { cmd: 'list_dialog_watchers' },
    { cmd: 'list_custom_scripts' },

    // 7. Proxy, VPN & Network
    { cmd: 'list_proxy_rotations' },
    { cmd: 'vpn_status' },
    { cmd: 'vpn_public_ip' },

    // 8. Settings & Diagnostics
    { cmd: 'get_settings_cmd' },
    { cmd: 'get_dashboard_stats' },
    { cmd: 'get_app_data_dir' },
    { cmd: 'get_storage_item', args: { key: 'whitelabel_config' } },
    { cmd: 'report_ui_alive' },
    { cmd: 'finish_scrcpy_bootstrap' },

    // 9. AI Assistant
    { cmd: 'assistant_status' },
    { cmd: 'assistant_send', args: { message: 'hello' } }
  ];

  let passed = 0;
  for (const { cmd, args } of testCommands) {
    const res = await fetch('http://127.0.0.1:50809/api/tauri/invoke', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ cmd, args: args || {} })
    });
    if (!res.ok) {
      throw new Error(`Failed to invoke ${cmd}: HTTP ${res.status}`);
    }
    const json = await res.json();
    console.log(`[PASS] ${cmd}:`, typeof json.result === 'object' && json.result !== null ? JSON.stringify(json.result).slice(0, 75) : json.result);
    passed++;
  }

  console.log('\n======================================================');
  console.log(`ALL ${passed} MULTI-DOMAIN UI IPC COMMANDS VERIFIED SUCCESSFUL!`);
  console.log('======================================================\n');

  await server.stop();
  setTimeout(() => process.exit(0), 200);
}

testAllUiIpc().catch((err) => {
  console.error('Test failed:', err);
  process.exit(1);
});
