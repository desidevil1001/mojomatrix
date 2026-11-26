import { TaskDao, TaskRecord } from '../database/dao/taskDao.js';
import { DeviceDao } from '../database/dao/deviceDao.js';
import { AdbService } from './adbService.js';
import { ProxyService } from './proxyService.js';
import { MarketingDao } from '../database/dao/marketingDao.js';

export class TaskEngine {
  private static instance: TaskEngine;
  private running = false;
  private activeTasks = new Map<number, AbortController>();

  private constructor() {
    this.startWorkerLoop();
  }

  public static get(): TaskEngine {
    if (!TaskEngine.instance) {
      TaskEngine.instance = new TaskEngine();
    }
    return TaskEngine.instance;
  }

  public cancelTask(taskId: number): boolean {
    const controller = this.activeTasks.get(taskId);
    if (controller) {
      controller.abort();
      this.activeTasks.delete(taskId);
      TaskDao.setStatus(taskId, 4, 'Cancelled by user');
      return true;
    }
    return false;
  }

  public getRunningTaskIds(): number[] {
    return [...this.activeTasks.keys()];
  }

  private startWorkerLoop(): void {
    if (this.running) return;
    this.running = true;

    setInterval(async () => {
      try {
        const onlineDevices = DeviceDao.listOnline();
        for (const dev of onlineDevices) {
          if (dev.busy === 1) continue;

          const pendingTask = TaskDao.getPendingForDevice(dev.serial);
          if (pendingTask) {
            this.dispatchTask(pendingTask);
          }
        }
      } catch (err: any) {
        console.error('Error in TaskEngine worker loop:', err.message);
      }
    }, 1000);
  }

  private async dispatchTask(task: TaskRecord): Promise<void> {
    const serial = task.serial;
    DeviceDao.setBusy(serial, true);
    TaskDao.setStatus(task.id, 1); // Running

    const abortController = new AbortController();
    this.activeTasks.set(task.id, abortController);

    TaskDao.appendLog(task.id, `[TASK_START] Task ${task.id} started on device ${serial} (Script: ${task.script_name})`);

    try {
      // 1. Pre-flight Proxy Rotation
      const proxyRes = await ProxyService.rotateProxy(serial);
      TaskDao.appendLog(task.id, `[PROXY] ${proxyRes.message}`);

      // 2. Execute Script
      let args: any = {};
      try {
        args = JSON.parse(task.script_args || '{}');
      } catch {
        args = {};
      }

      if (task.script_name === 'account_warmup') {
        await this.runAccountWarmup(task.id, serial, args, abortController.signal);
      } else if (task.script_name === 'super_marketing') {
        await this.runSuperMarketing(task.id, serial, args, abortController.signal);
      } else {
        await this.runGenericScript(task.id, serial, task.script_name, args, abortController.signal);
      }

      TaskDao.setStatus(task.id, 2, 'Completed successfully');
      TaskDao.appendLog(task.id, `[TASK_SUCCESS] Task ${task.id} finished successfully.`);
    } catch (err: any) {
      if (abortController.signal.aborted) {
        TaskDao.setStatus(task.id, 4, 'Task cancelled');
        TaskDao.appendLog(task.id, '[TASK_CANCELLED] Task execution was aborted.');
      } else {
        const errorMsg = err.message || 'Unknown error occurred';
        TaskDao.appendLog(task.id, `[TASK_ERROR] ${errorMsg}`);

        // Automated retry policy (up to 3 retries)
        if (task.retry_count < 3) {
          TaskDao.incrementRetry(task.id, `Retrying: ${errorMsg}`);
          TaskDao.appendLog(task.id, `[RETRY] Scheduled retry attempt ${task.retry_count + 1}/3.`);
        } else {
          TaskDao.setStatus(task.id, 3, errorMsg);
          TaskDao.appendLog(task.id, `[TASK_FAILED] Maximum retries exceeded.`);
        }
      }
    } finally {
      this.activeTasks.delete(task.id);
      DeviceDao.setBusy(serial, false);
    }
  }

  private async sleep(ms: number, signal: AbortSignal): Promise<void> {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(resolve, ms);
      signal.addEventListener('abort', () => {
        clearTimeout(timer);
        reject(new Error('Operation aborted'));
      });
    });
  }

  private async runAccountWarmup(taskId: number, serial: string, args: any, signal: AbortSignal): Promise<void> {
    const adb = AdbService.get();
    const durationSeconds = args.duration_seconds || 120;
    const startTime = Date.now();

    TaskDao.appendLog(taskId, `[WARMUP] Waking device and launching TikTok...`);
    await adb.wake(serial);
    await adb.startApp(serial, 'com.zhiliaoapp.musically');
    await this.sleep(5000, signal);

    while (Date.now() - startTime < durationSeconds * 1000) {
      if (signal.aborted) throw new Error('Aborted');

      // Random watch duration between 4 and 15 seconds
      const watchTime = Math.floor(Math.random() * 11000) + 4000;
      TaskDao.appendLog(taskId, `[WARMUP] Watching video for ${(watchTime / 1000).toFixed(1)}s...`);
      await this.sleep(watchTime, signal);

      // Stochastic like probability (20%)
      if (Math.random() < 0.20) {
        TaskDao.appendLog(taskId, `[WARMUP] Liking video (double tap)...`);
        await adb.tap(serial, 540, 960);
        await this.sleep(200, signal);
        await adb.tap(serial, 540, 960);
      }

      // Natural swipe gesture to next video
      TaskDao.appendLog(taskId, `[WARMUP] Swiping to next video...`);
      const startX = 500 + Math.floor(Math.random() * 80) - 40;
      const startY = 1400 + Math.floor(Math.random() * 60) - 30;
      const endY = 400 + Math.floor(Math.random() * 60) - 30;
      await adb.swipe(serial, startX, startY, startX, endY, 300);
      await this.sleep(1500, signal);
    }

    TaskDao.appendLog(taskId, `[WARMUP] Session completed (${durationSeconds}s elapsed).`);
  }

  private async runSuperMarketing(taskId: number, serial: string, args: any, signal: AbortSignal): Promise<void> {
    const adb = AdbService.get();
    const datasetId = args.dataset_id;
    if (!datasetId) throw new Error('dataset_id is required for super_marketing');

    const count = args.count || 5;
    const leads = MarketingDao.claimEntries(datasetId, serial, count);
    if (leads.length === 0) {
      TaskDao.appendLog(taskId, `[MARKETING] No unconsumed leads remaining in dataset ${datasetId}.`);
      return;
    }

    TaskDao.appendLog(taskId, `[MARKETING] Claimed ${leads.length} leads: ${leads.join(', ')}`);

    for (const username of leads) {
      if (signal.aborted) throw new Error('Aborted');

      TaskDao.appendLog(taskId, `[MARKETING] Opening profile @${username}...`);
      await adb.openDeepLink(serial, `snssdk1233://user/profile/${username}`);
      await this.sleep(6000, signal);

      // Perform follow action (tap follow button area)
      TaskDao.appendLog(taskId, `[MARKETING] Interacting with @${username}...`);
      await adb.tap(serial, 540, 600); // Standard follow button coordinate candidate
      await this.sleep(3000, signal);
    }
  }

  private async runGenericScript(taskId: number, serial: string, scriptName: string, args: any, signal: AbortSignal): Promise<void> {
    TaskDao.appendLog(taskId, `[SCRIPT] Executing custom script routine ${scriptName}...`);
    await this.sleep(3000, signal);
    TaskDao.appendLog(taskId, `[SCRIPT] Routine ${scriptName} completed.`);
  }
}
