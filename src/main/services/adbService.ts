import { exec, spawn } from 'node:child_process';
import { promisify } from 'node:util';
import { DeviceDao } from '../database/dao/deviceDao.js';

const execAsync = promisify(exec);

export class AdbService {
  private static instance: AdbService;
  private adbCommand = 'adb';
  private pollTimer: NodeJS.Timeout | null = null;

  private constructor() {
    this.startDiscoveryLoop();
  }

  public static get(): AdbService {
    if (!AdbService.instance) {
      AdbService.instance = new AdbService();
    }
    return AdbService.instance;
  }

  public setAdbPath(path: string) {
    this.adbCommand = path;
  }

  public async execCommand(serial: string, cmd: string): Promise<{ stdout: string; stderr: string; exitCode: number }> {
    try {
      const fullCmd = `${this.adbCommand} -s ${serial} ${cmd}`;
      const { stdout, stderr } = await execAsync(fullCmd);
      return { stdout: stdout.trim(), stderr: stderr.trim(), exitCode: 0 };
    } catch (err: any) {
      return { stdout: '', stderr: err.message, exitCode: err.code || 1 };
    }
  }

  public async shell(serial: string, command: string): Promise<string> {
    const res = await this.execCommand(serial, `shell "${command.replace(/"/g, '\\"')}"`);
    return res.stdout;
  }

  public async tap(serial: string, x: number, y: number): Promise<void> {
    await this.shell(serial, `input tap ${Math.round(x)} ${Math.round(y)}`);
  }

  public async swipe(serial: string, x1: number, y1: number, x2: number, y2: number, durationMs = 300): Promise<void> {
    await this.shell(serial, `input swipe ${Math.round(x1)} ${Math.round(y1)} ${Math.round(x2)} ${Math.round(y2)} ${durationMs}`);
  }

  public async inputText(serial: string, text: string): Promise<void> {
    const escaped = text.replace(/([ '`"\\()])/g, '\\$1');
    await this.shell(serial, `input text "${escaped}"`);
  }

  public async keyevent(serial: string, keyCode: number): Promise<void> {
    await this.shell(serial, `input keyevent ${keyCode}`);
  }

  public async wake(serial: string): Promise<void> {
    await this.keyevent(serial, 224); // KEYCODE_WAKEUP
  }

  public async sleep(serial: string): Promise<void> {
    await this.keyevent(serial, 223); // KEYCODE_SLEEP
  }

  public async pushFile(serial: string, localPath: string, remotePath: string): Promise<void> {
    await this.execCommand(serial, `push "${localPath}" "${remotePath}"`);
  }

  public async detectCurrentPackage(serial: string): Promise<string> {
    const out = await this.shell(serial, 'dumpsys window | grep -E "mCurrentFocus|mFocusedApp"');
    const match = out.match(/([a-zA-Z0-9_\.]+)\/([a-zA-Z0-9_\.]+)/);
    return match ? match[1] : '';
  }

  public async startApp(serial: string, packageName: string): Promise<void> {
    await this.shell(serial, `monkey -p ${packageName} -c android.intent.category.LAUNCHER 1`);
  }

  public async stopApp(serial: string, packageName: string): Promise<void> {
    await this.shell(serial, `am force-stop ${packageName}`);
  }

  public async openDeepLink(serial: string, url: string): Promise<void> {
    await this.shell(serial, `am start -a android.intent.action.VIEW -d "${url}"`);
  }

  public async listConnectedDevices(): Promise<{ serial: string; model: string; product: string }[]> {
    try {
      const { stdout } = await execAsync(`${this.adbCommand} devices -l`);
      const lines = stdout.split('\n');
      const devices: { serial: string; model: string; product: string }[] = [];

      for (let i = 1; i < lines.length; i++) {
        const line = lines[i].trim();
        if (!line) continue;
        const parts = line.split(/\s+/);
        if (parts.length >= 2 && parts[1] === 'device') {
          const serial = parts[0];
          const modelMatch = line.match(/model:([^\s]+)/);
          const productMatch = line.match(/product:([^\s]+)/);
          devices.push({
            serial,
            model: modelMatch ? modelMatch[1] : 'Android Device',
            product: productMatch ? productMatch[1] : ''
          });
        }
      }
      return devices;
    } catch {
      return [];
    }
  }

  public startDiscoveryLoop(): void {
    if (this.pollTimer) return;
    this.pollTimer = setInterval(async () => {
      try {
        const liveDevices = await this.listConnectedDevices();
        const liveSerials = new Set(liveDevices.map(d => d.serial));

        // Mark missing devices as offline
        const dbDevices = DeviceDao.listAll();
        for (const dev of dbDevices) {
          if (!liveSerials.has(dev.serial) && !dev.serial.startsWith('SIMULATOR') && dev.online === 1) {
            DeviceDao.setOnline(dev.serial, false);
          }
        }

        // Upsert online devices
        for (const dev of liveDevices) {
          DeviceDao.upsertDevice({
            serial: dev.serial,
            name: dev.model,
            online: 1
          });
        }
      } catch {
        // ADB server might be temporarily starting
      }
    }, 2000);
  }

  public stopDiscoveryLoop(): void {
    if (this.pollTimer) {
      clearInterval(this.pollTimer);
      this.pollTimer = null;
    }
  }
}
