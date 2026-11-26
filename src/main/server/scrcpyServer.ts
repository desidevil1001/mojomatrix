import { WebSocketServer } from 'ws';
import { exec } from 'node:child_process';
import { promisify } from 'node:util';
import fs from 'node:fs';

const execAsync = promisify(exec);

export class ScrcpyStreamServer {
  private wss: WebSocketServer | null = null;
  private simulatorFrame: Buffer;

  constructor() {
    // Read or fallback to test_frame.png
    try {
      this.simulatorFrame = fs.readFileSync('test_frame.png');
    } catch {
      this.simulatorFrame = Buffer.alloc(100);
    }
  }

  public start(port = 50810) {
    this.wss = new WebSocketServer({ port, host: '127.0.0.1' });
    console.log(`[SCRCPY-WS] Stream server listening on ws://127.0.0.1:${port}`);

    this.wss.on('connection', (ws) => {
      console.log('[SCRCPY-WS] Client connected');
      let serial = '8501dfc6';
      let handshakeStep = 0;
      let streamInterval: NodeJS.Timeout | null = null;
      let isCapturing = false;
      let isRealDevice = true;
      let hasLoggedDisconnect = false;

      ws.on('message', async (data) => {
        const str = data.toString().trim();

        // Handshake steps 0 to 5
        if (handshakeStep === 0) {
          serial = str;
          handshakeStep++;
          console.log(`[SCRCPY-WS] Target serial: ${serial}`);
        } else if (handshakeStep < 5) {
          handshakeStep++;
        } else if (handshakeStep === 5) {
          handshakeStep++;
          console.log(`[SCRCPY-WS] Handshake configuration complete. Sending device parameters...`);

          isRealDevice = !serial.startsWith('SIMULATOR');
          const devName = isRealDevice ? `${serial}\0` : 'MojoMatrix Simulator\0';
          const resStr = isRealDevice ? '1080x1920' : '1080x2400';

          // Send message 0 (deviceName) & message 1 (resolution)
          ws.send(devName);
          ws.send(resStr);
          console.log(`[SCRCPY-WS] Sent deviceName and resolution (${resStr})`);

          // Function to capture and send single frame
          const sendFrame = async () => {
            if (isCapturing || ws.readyState !== ws.OPEN) return;
            isCapturing = true;
            try {
              let frame: Buffer;
              if (isRealDevice) {
                const res = await execAsync(`adb -s ${serial} exec-out screencap -p`, {
                  encoding: 'buffer',
                  maxBuffer: 10 * 1024 * 1024
                });
                frame = res.stdout;
              } else {
                try {
                  frame = fs.readFileSync('test_frame.png');
                } catch {
                  frame = this.simulatorFrame;
                }
              }

              if (frame && frame.length > 0 && ws.readyState === ws.OPEN) {
                const header = Buffer.alloc(12);
                header.writeBigInt64BE(BigInt(Date.now()), 0);
                header.writeUInt32BE(frame.length, 8);
                ws.send(Buffer.concat([header, frame]));
                console.log(`[SCRCPY-WS] Sent frame (${frame.length} bytes) to ${serial}`);
                hasLoggedDisconnect = false;
              }
            } catch (err: any) {
              if (!hasLoggedDisconnect) {
                console.warn(`[SCRCPY-WS] Frame capture error for ${serial}:`, err.message);
                hasLoggedDisconnect = true;
              }
            } finally {
              isCapturing = false;
            }
          };

          // Send initial frame immediately
          setTimeout(sendFrame, 150);

          // Stream frames every 1.5s
          streamInterval = setInterval(sendFrame, 1500);
        } else {
          // Touch / key controls
          try {
            const ctrl = JSON.parse(str);
            if (ctrl.type === 'touch' && isRealDevice) {
              const x = Math.round(parseFloat(ctrl.x) * 1080);
              const y = Math.round(parseFloat(ctrl.y) * 1920);
              if (ctrl.operation === 'd') {
                execAsync(`adb -s ${serial} shell input tap ${x} ${y}`).catch(() => {});
              }
            }
          } catch {
            // Non-JSON control packet
          }
        }
      });

      ws.on('close', () => {
        console.log('[SCRCPY-WS] Client disconnected');
        if (streamInterval) clearInterval(streamInterval);
      });

      ws.on('error', (err) => {
        console.error('[SCRCPY-WS] WebSocket error:', err.message);
        if (streamInterval) clearInterval(streamInterval);
      });
    });
  }

  public stop() {
    if (this.wss) {
      this.wss.close();
      this.wss = null;
    }
  }
}
