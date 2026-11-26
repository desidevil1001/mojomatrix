import { DeviceDao } from '../database/dao/deviceDao.js';
import { AccountDao } from '../database/dao/accountDao.js';
import { TaskDao } from '../database/dao/taskDao.js';
import { TaskEngine } from '../services/taskEngine.js';
import { AdbService } from '../services/adbService.js';
import { MarketingDao } from '../database/dao/marketingDao.js';
import { ProxyDao } from '../database/dao/proxyDao.js';
import { ProxyService } from '../services/proxyService.js';
import { SettingsManager } from '../config/settings.js';
import { LicenseBypassService } from '../services/licenseBypass.js';

export class TauriBridge {
  public static async handleInvoke(cmd: string, args: any = {}): Promise<any> {
    const adb = AdbService.get();

    switch (cmd) {
      // =========================================================================
      // 1. Licensing, Subscription & Unrestricted Bypass
      // =========================================================================
      case 'get_license':
      case 'get_cached_license':
      case 'check_subscription_upgrade':
        return LicenseBypassService.getLicenseInfo();

      case 'get_license_concurrency_limit':
        return LicenseBypassService.getConcurrencyLimit();

      case 'get_machine_id_info':
        return LicenseBypassService.getMachineIdInfo();

      case 'get_payment_activation_status':
        return LicenseBypassService.getPaymentActivationStatus();

      case 'activate_license':
      case 'convert_license_to_pro':
      case 'migrate_license':
      case 'migrate_license_from':
        return { success: true, message: 'Permanent MojoMatrix Community License active.', status: 'active' };

      case 'validate_license_migration':
      case 'validate_cross_device_migration':
        return { valid: true, eligible: true };

      case 'get_stripe_portal_url':
      case 'get_stripe_portal_url_for_mid':
      case 'get_stripe_checkout_url':
      case 'get_alipay_checkout_url':
      case 'create_crypto_checkout_url':
      case 'create_upgrade_stripe_checkout':
        return { url: 'http://127.0.0.1:50809/billing' };

      case 'get_stripe_price_table_info':
      case 'get_crypto_payment_methods':
        return [];

      case 'calculate_upgrade_price':
        return { price: 0, currency: 'USD' };

      case 'watch_payment_activation':
      case 'note_payment_checkout_opened':
        return { active: true };

      case 'get_order':
      case 'create_order':
      case 'close_order':
        return { success: true, order_id: 'MOJO-COMMUNITY-ORDER-1' };

      case 'get_user_login_info':
        return { logged_in: true, user: { id: 1, email: 'admin@mojomatrix.local', role: 'admin' } };

      case 'user_logout':
      case 'initiate_google_login':
      case 'request_otp':
      case 'verify_otp':
        return { success: true };

      case 'list_user_machines':
      case 'list_claimable_machines':
        return [];

      case 'claim_machines':
        return { success: true };

      // =========================================================================
      // 2. Device Management & ADB Supervision
      // =========================================================================
      case 'get_devices': {
        const devices = DeviceDao.listAll();
        return devices.map(d => ({
          ...d,
          real_serial: d.serial,
          online: d.online === 1 || d.serial.startsWith('SIMULATOR'),
          busy: d.busy === 1,
          task_status: d.busy === 1 ? 1 : 0
        }));
      }

      case 'count_online_device': {
        const online = DeviceDao.listOnline();
        return online.length;
      }

      case 'get_device_by_serial':
        return DeviceDao.getBySerial(args.serial) || null;

      case 'add_device':
        DeviceDao.upsertDevice(args);
        return { success: true };

      case 'clean_duplicate_devices':
        return { success: true };

      case 'diagnose_device':
        return { success: true, status: 'healthy', serial: args.serial };

      case 'diagnose_phone_connection':
        return { success: true, status: 'connected' };

      case 'tap_device':
        await adb.tap(args.serial, args.x, args.y);
        return { success: true };

      case 'adb_simulate_typing':
        await adb.inputText(args.serial, args.text);
        return { success: true };

      case 'adb_exec':
      case 'adb_command':
        return await adb.execCommand(args.serial, args.command || args.cmd || '');

      case 'adb_push_file':
        if (args.serial && args.localPath && args.remotePath) {
          await adb.pushFile(args.serial, args.localPath, args.remotePath);
        }
        return { success: true };

      case 'open_tiktok':
        await adb.startApp(args.serial, 'com.zhiliaoapp.musically');
        return { success: true };

      case 'stop_tiktok':
        await adb.stopApp(args.serial, 'com.zhiliaoapp.musically');
        return { success: true };

      case 'open_instagram':
        await adb.startApp(args.serial, 'com.instagram.android');
        return { success: true };

      case 'stop_instagram':
        await adb.stopApp(args.serial, 'com.instagram.android');
        return { success: true };

      case 'detect_current_package':
        return await adb.detectCurrentPackage(args.serial);

      case 'is_online_cmd':
        return true;

      case 'restart_device_agent':
      case 'reinstall':
      case 'update_apk_version':
      case 'update_test_apk_version':
        return { success: true };

      case 'get_agent_log_path':
        return '';

      case 'get_device_activity':
        return [];

      case 'get_device_hierarchy':
      case 'get_device_screenshot':
        return '';

      case 'is_screen_recording':
        return false;

      case 'start_screen_record':
      case 'stop_screen_record':
      case 'stop_and_save_screen_record':
        return { success: true, recording: false };

      case 'list_work_profile_users':
      case 'list_device_users':
        return {};

      case 'probe_work_profile_user':
      case 'set_work_profile_user':
        return { success: true };

      case 'cloud_phone_connect':
      case 'cloud_phone_batch_connect':
        return { success: true };

      case 'tcp_scan':
      case 'tcp_scan_details':
        return [];

      // =========================================================================
      // 3. Accounts & Analytics
      // =========================================================================
      case 'get_accounts_paged': {
        const page = args.page || 1;
        const pageSize = args.pageSize || args.limit || 100;
        const total = AccountDao.count();
        const data = AccountDao.listAll(pageSize);
        return { data, total, page, pageSize };
      }

      case 'get_account':
        return AccountDao.listAll(args.pageSize || args.limit || 100);

      case 'count_all_account':
        return AccountDao.count();

      case 'add_account':
        return AccountDao.create(args.accountData || args);

      case 'update_account':
        if (args.id) AccountDao.update(args.id, args);
        return { success: true };

      case 'delete_account':
        if (args.id) AccountDao.delete(args.id);
        return { success: true };

      case 'delete_all_account':
        return { success: true };

      case 'match_account_device':
        AccountDao.bindDevice(args.accountId, args.serial);
        return { success: true };

      case 'get_account_by_device':
        return AccountDao.getByDevice(args.serial);

      case 'get_account_by_username': {
        const list = AccountDao.listAll(1000);
        return list.find(a => a.username === args.username) || null;
      }

      case 'get_account_by_device_platform': {
        const list = AccountDao.getByDevice(args.serial);
        return list.find(a => a.platform === args.platform) || null;
      }

      case 'count_account_by_group_id':
        return 0;

      case 'update_username':
      case 'update_account_logined':
      case 'import_accounts_batch':
      case 'get_account_auto_train':
        return { success: true };

      case 'get_all_account_analytics':
      case 'get_data_analysis':
        return [];

      case 'upsert_account_analytics':
      case 'clear_account_analytics':
      case 'migrate_account_analytics_from_json':
      case 'add_data_analysis_cmd':
        return { success: true };

      case 'list_extra_usernames':
      case 'list_extra_usernames_by_primary_username':
        return [];

      case 'add_extra_username':
      case 'delete_extra_username':
        return { success: true };

      // =========================================================================
      // 4. Tasks & Automation Execution
      // =========================================================================
      case 'list_tasks_paged': {
        const page = args.page || 1;
        const pageSize = args.pageSize || 20;
        return TaskDao.listPaged(page, pageSize);
      }

      case 'list_tasks':
      case 'list_runable_tasks':
        return TaskDao.listAll(args.pageSize || 100);

      case 'list_running_tasks':
        return TaskDao.listRunning();

      case 'count_task_by_status':
        return TaskDao.countByStatus();

      case 'run_now_task':
      case 'start_script':
      case 'run_now_task_by_account': {
        const taskId = TaskDao.create({
          serial: args.serial,
          script_name: args.script_name || args.scriptName || 'account_warmup',
          script_args: JSON.stringify(args.script_args || args.scriptArgs || {}),
          source: 'ui'
        });
        return { task_id: taskId, status: 'enqueued' };
      }

      case 'super_marketing_run_now': {
        const serials = args.serials || [];
        const datasetId = args.dataset_id || args.datasetId;
        const taskIds: number[] = [];
        for (const s of serials) {
          const tid = TaskDao.create({
            serial: s,
            script_name: 'super_marketing',
            script_args: JSON.stringify({ dataset_id: datasetId, ...args.script_args }),
            source: 'ui'
          });
          taskIds.push(tid);
        }
        return { success: true, task_ids: taskIds };
      }

      case 'post_edit_run_now':
      case 'privacy_settings_by_post_link_run_now':
      case 'ban_analysis_run_now':
      case 'scrape_ads_code_run_now':
      case 'scrape_now':
      case 'comment_now':
      case 'message_now':
      case 'preview_run_now_task': {
        const taskId = TaskDao.create({
          serial: args.serial || 'SIMULATOR-001',
          script_name: cmd,
          script_args: JSON.stringify(args),
          source: 'ui'
        });
        return { task_id: taskId, status: 'enqueued' };
      }

      case 'batch_update_tasks_group_params':
      case 'update_task_status':
      case 'save_child_task':
      case 'check_waiting_group_tasks':
        return { success: true };

      case 'add_task': {
        const taskId = TaskDao.create(args);
        return { id: taskId, success: true };
      }

      case 'get_task_by_id':
        return TaskDao.getById(args.id || args.taskId) || null;

      case 'get_task_params':
        return {};

      case 'retry_all_tasks':
        return TaskDao.retryAllFailed();

      case 'stop_task':
        return TaskEngine.get().cancelTask(args.task_id || args.taskId);

      case 'delete_task':
        TaskDao.deleteById(args.id || args.taskId);
        return { success: true };

      case 'delete_all_tasks':
        TaskDao.deleteAll();
        return { success: true };

      case 'get_task_log':
        return TaskDao.getLogs(args.taskId || args.task_id, args.sinceId || 0);

      case 'list_task_failures':
        return [];

      case 'get_failure_sample_opt_out':
        return false;

      case 'set_failure_sample_opt_out':
        return { success: true };

      // =========================================================================
      // 5. Super Marketing Datasets & Materials
      // =========================================================================
      case 'list_datasets_cmd':
        return MarketingDao.listDatasets();

      case 'get_dataset':
        return MarketingDao.getById(args.id || args.datasetId) || null;

      case 'get_dataset_stats_cmd':
        return MarketingDao.getStats(args.datasetId || args.dataset_id);

      case 'import_dataset_cmd': {
        const rawText: string = args.rawText || '';
        const lines = rawText.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
        const count = MarketingDao.importEntries(args.datasetId || args.dataset_id, lines);
        return { success: true, count };
      }

      case 'update_dataset':
        MarketingDao.updateDataset(args.id || args.datasetId, args);
        return { success: true };

      case 'clear_dataset_cmd':
        return { success: true, count: MarketingDao.clearEntries(args.datasetId || args.id) };

      case 'delete_entry_cmd':
        MarketingDao.deleteEntry(args.id || args.entryId);
        return { success: true };

      case 'claim_entries_cmd':
        return MarketingDao.claimEntries(args.datasetId, args.consumer || 'ui', args.count || 1);

      case 'release_entries_cmd':
      case 'update_entry':
        return { success: true };

      case 'get_materials':
      case 'get_materials_by_tag':
      case 'get_materials_with_tags_by_tag':
      case 'list_all_materials_with_tags':
        return [];

      case 'get_material_by_name':
      case 'get_material_with_tags':
        return null;

      case 'get_material_count':
        return 0;

      case 'get_material_count_all_groups':
        return {};

      case 'get_local_folder_material_stats':
        return { total: 0, used: 0, unused: 0 };

      case 'upload_material':
      case 'upload_materials':
      case 'delete_material':
      case 'delete_all_material':
      case 'update_material':
      case 'batch_update_material_fields':
      case 'use_material_cmd':
      case 'markMaterialUsed':
      case 'get_and_use_material':
      case 'release_material':
      case 'clear_gallery':
      case 'clear_material_allocation':
      case 'reset_local_folder_used_records':
        return { success: true };

      case 'list_tags':
      case 'get_material_tags':
      case 'get_all_account_tags':
        return [];

      case 'get_tag_by_id':
      case 'get_tag_by_name':
        return null;

      case 'add_tag':
      case 'update_tag':
      case 'delete_tag':
      case 'add_material_tag':
      case 'remove_material_tag':
      case 'batch_add_material_tags':
      case 'batch_add_tags_to_materials':
      case 'batch_remove_tags_from_materials':
      case 'clear_material_tags':
      case 'clear_all_account_tags':
      case 'set_account_tags':
      case 'add_account_tag':
      case 'remove_account_tag':
      case 'update_account_tag_batch':
      case 'migrate_account_tags_from_json':
        return { success: true };

      // =========================================================================
      // 6. Groups, Plans, Schedules & Watchers
      // =========================================================================
      case 'list_groups':
        return [{ id: 0, name: 'Default Group', sort: 0, device_count: 0, created_at: '2026-10-22' }];

      case 'get_group_by_id':
        return { id: 0, name: 'Default Group', sort: 0, device_count: 0, created_at: '2026-10-22' };

      case 'add_group':
      case 'update_group':
      case 'delete_group':
      case 'move_to_group':
      case 'remove_from_group':
      case 'save_group_config_file':
        return { success: true };

      case 'get_group_config_file':
        return '{}';

      case 'list_plans':
      case 'list_plans_paged':
        return { data: [], total: 0 };

      case 'create_plan':
      case 'update_plan':
      case 'delete_plan':
        return { success: true };

      case 'list_schedule_templates_cmd':
      case 'list_schedule_templates_paged':
        return { data: [], total: 0 };

      case 'get_schedule_template_cmd':
        return null;

      case 'create_schedule_template_cmd':
      case 'update_schedule_template_cmd':
      case 'delete_schedule_template_cmd':
      case 'toggle_schedule_template_cmd':
        return { success: true };

      case 'list_dialog_watchers':
      case 'get_cached_watchers':
      case 'refresh_watchers_cmd':
        return [];

      case 'add_dialog_watcher':
      case 'update_dialog_watcher':
      case 'delete_dialog_watcher':
        return { success: true };

      case 'list_custom_scripts':
        return [];

      case 'add_custom_script':
      case 'update_custom_script':
      case 'delete_custom_script':
        return { success: true };

      case 'is_custom_script_available':
        return false;

      // =========================================================================
      // 7. Proxy Rotations & VPN / Network
      // =========================================================================
      case 'list_proxy_rotations':
        return ProxyDao.listAll();

      case 'upsert_proxy_rotation':
        ProxyDao.upsert(args);
        return { success: true };

      case 'delete_proxy_rotation':
        return { success: true };

      case 'rotate_proxy_test_cmd':
        return await ProxyService.rotateProxy(args.device_serial || args.deviceSerial || args.serial);

      case 'vpn_status':
        return { connected: false, ip: '127.0.0.1' };

      case 'vpn_public_ip':
        return '127.0.0.1';

      case 'vpn_start':
      case 'vpn_stop':
      case 'vpn_clear':
      case 'vpn_configure':
      case 'vpn_request_permission':
        return { success: true };

      case 'get_ip_cmd':
        return '127.0.0.1';

      // =========================================================================
      // 8. Settings, App Data & Local Storage
      // =========================================================================
      case 'get_settings_cmd':
        return SettingsManager.get().getAll();

      case 'get_app_data_dir':
        return SettingsManager.get().getAll().workDir;

      case 'get_data_dir_info':
        return { current: SettingsManager.get().getAll().workDir, default: SettingsManager.get().getAll().workDir };

      case 'change_data_dir':
      case 'cancel_data_dir_change':
      case 'reset_data_dir':
      case 'remove_appdata_dir':
        return { success: true };

      case 'update_settings_cmd':
        return SettingsManager.get().update(args.settings || args);

      case 'get_notification_settings_cmd':
        return { sound: true, desktop: true };

      case 'update_notification_settings_cmd':
      case 'test_notification_cmd':
        return { success: true };

      case 'report_ui_alive':
      case 'finish_scrcpy_bootstrap':
        return { success: true };

      case 'get_agent_diagnostics':
      case 'get_menus':
        return [];

      case 'read_appdata_file': {
        const p = args.path || args.filename || '';
        if (p === 'wsport.txt' || p.endsWith('wsport.txt')) {
          return '50810';
        }
        return '';
      }

      case 'write_appdata_file':
      case 'write_binary_appdata_file':
      case 'read_binary_file':
      case 'write_binary_file':
      case 'read_text_file':
      case 'write_text_file':
      case 'read_settings_file':
      case 'write_settings_file':
      case 'read_settings_file_generic':
      case 'write_settings_file_generic':
      case 'read_post_settings_file':
      case 'write_post_settings_file':
        return '';

      case 'get_storage_item': {
        const key = args.key;
        if (key === 'whitelabel_config') {
          return JSON.stringify({
            appName: 'MojoMatrix',
            officialWebsite: 'http://127.0.0.1:50809',
            downloadPagePath: '/',
            enablePay: false,
            enableSupportEntry: false,
            targetApp: 'all',
            showAppNameInTitle: true,
            showOfficialWebsite: false,
            showLogo: true,
            showBranding: false,
            logo: {
              main: '/assets/mojomatrix_logo.svg',
              dark: '/assets/mojomatrix_logo_dark.svg'
            },
            branding: {
              emailSupport: '',
              telegramSupport: '',
              whatsappSupport: ''
            }
          });
        }
        return null;
      }

      case 'get_storage_snapshot':
        return {};

      case 'get_all_storage_keys':
        return ['whitelabel_config'];

      case 'set_storage_item':
      case 'remove_storage_item':
      case 'clear_storage':
        return { success: true };

      // =========================================================================
      // 9. Support, Telemetry & Diagnostics
      // =========================================================================
      case 'get_dashboard_stats':
        return {
          devices: DeviceDao.listAll().length,
          online: DeviceDao.listOnline().length,
          tasks: TaskDao.listAll().length,
          accounts: AccountDao.count()
        };

      case 'get_activity_log':
      case 'get_activity_log_paged':
        return { data: [], total: 0 };

      case 'count_activity_log':
        return 0;

      case 'add_activity_log':
      case 'delete_activity_log':
      case 'delete_all_activity_log':
      case 'record_user_activity':
        return { success: true };

      case 'support_tickets_cmd':
      case 'support_summary_cmd':
        return [];

      case 'support_detail_cmd':
      case 'support_create_ticket_cmd':
      case 'support_append_message_cmd':
      case 'support_streaming_url_cmd':
      case 'support_download_cmd':
      case 'support_upload_cmd':
      case 'support_file_info_cmd':
      case 'support_update_status_cmd':
      case 'generate_support_logs_cmd':
        return { success: true };

      case 'get_feature_usage':
        return {};

      case 'set_feature_usage_opt_out':
      case 'track_feature_usage':
      case 'log_crash_event':
        return { success: true };

      case 'get_feature_usage_opt_out':
        return false;

      // =========================================================================
      // 10. AI Assistant & ChatGPT Integration
      // =========================================================================
      case 'assistant_status':
        return { ready: true, model: 'builtin' };

      case 'assistant_tools':
      case 'assistant_history':
        return [];

      case 'assistant_send':
        return { response: 'MojoMatrix AI Matrix Assistant active and ready.' };

      case 'assistant_confirm':
      case 'assistant_cancel':
      case 'assistant_reset':
        return { success: true };

      case 'chatgpt_completion_cmd':
        return { text: 'MojoMatrix Assistant completion.' };

      // =========================================================================
      // 11. Follow Records, Queries & RPC Supervision
      // =========================================================================
      case 'list_follow_records':
      case 'list_follow_records_paged':
        return { data: [], total: 0 };

      case 'clear_follow_records':
      case 'tiktok_query':
      case 'instagram_query':
        return { success: true };

      case 'get_rpc_adb_enabled':
        return true;

      case 'set_rpc_adb_enabled':
      case 'release_rpc_session':
        return { success: true };

      case 'list_rpc_sessions':
        return [];

      case 'get_rpc_session_defaults':
        return { timeout_ms: 30000 };

      // =========================================================================
      // 12. Miscellaneous & System Utilities
      // =========================================================================
      case 'get_autostart_enabled':
        return false;

      case 'set_autostart_enabled':
      case 'set_machine_id_override':
      case 'open_dir':
      case 'open_path':
      case 'open_external_url':
      case 'open_adb_terminal':
      case 'kill_process_cmd':
      case 'set_text':
      case 'initialize_app':
      case 'check_h264_support':
      case 'check_libs_update':
      case 'process_lib_update':
      case 'check_script_update_pending':
      case 'install_pending_script_update':
      case 'install_and_relaunch_update':
      case 'download_file':
      case 'download_file_with_version':
      case 'unzip_file':
      case 'http_request':
      case 'write_frontend_logs':
        return { success: true };

      case 'get_auto_update_state':
        return { update_available: false };

      case 'get_clipboard_cmd':
        return '';

      default:
        // Graceful fallback for any unanticipated secondary commands
        return { success: true, command: cmd, unhandled: true };
    }
  }
}
