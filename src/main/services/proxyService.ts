import { ProxyDao } from '../database/dao/proxyDao.js';

export class ProxyService {
  public static async rotateProxy(serial: string): Promise<{ success: boolean; message: string }> {
    const config = ProxyDao.getBySerial(serial);
    if (!config || !config.rotation_url) {
      return { success: true, message: 'No proxy rotation configured for this device' };
    }

    const now = Date.now();
    const lastRotated = config.last_rotated_at ? new Date(config.last_rotated_at).getTime() : 0;
    const cooldownMs = (config.cooldown_secs || 30) * 1000;

    if (now - lastRotated < cooldownMs) {
      const waitRemaining = Math.ceil((cooldownMs - (now - lastRotated)) / 1000);
      return { success: true, message: `Rotation skipped due to active cooldown (${waitRemaining}s left)` };
    }

    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), config.timeout_ms || 10000);

      const res = await fetch(config.rotation_url, {
        method: config.method || 'GET',
        headers: config.headers ? JSON.parse(config.headers) : {},
        signal: controller.signal
      });
      clearTimeout(timeout);

      if (res.ok) {
        if (config.wait_secs > 0) {
          await new Promise(r => setTimeout(r, config.wait_secs * 1000));
        }
        ProxyDao.updateStatus(serial, 'success', `Rotated via HTTP ${res.status}`);
        return { success: true, message: 'Proxy rotation triggered successfully' };
      } else {
        ProxyDao.updateStatus(serial, 'failed', `Vendor returned HTTP ${res.status}`);
        return { success: false, message: `Proxy vendor error HTTP ${res.status}` };
      }
    } catch (err: any) {
      ProxyDao.updateStatus(serial, 'failed', err.message);
      return { success: false, message: `Proxy rotation failed: ${err.message}` };
    }
  }
}
