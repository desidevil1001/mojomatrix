import path from 'node:path';
import fs from 'node:fs';
import os from 'node:os';

export interface MojoMatrixSettings {
  apiBaseUrl: string;
  rpcAdbEnabled: boolean;
  workDir: string;
  openaiApiKey: string;
  openaiEndpoint: string;
  openaiModel: string;
  notifications: {
    allTasksCompleted: boolean;
    minFinishedTasks: number;
    telegram: {
      enabled: boolean;
      botToken: string;
      chatId: string;
    };
    webhook: {
      enabled: boolean;
      url: string;
    };
  };
}

const defaultSettings: MojoMatrixSettings = {
  apiBaseUrl: 'http://127.0.0.1:50809',
  rpcAdbEnabled: true,
  workDir: path.join(os.homedir(), '.mojomatrix'),
  openaiApiKey: '',
  openaiEndpoint: 'https://api.openai.com/v1',
  openaiModel: 'gpt-4o',
  notifications: {
    allTasksCompleted: true,
    minFinishedTasks: 1,
    telegram: {
      enabled: false,
      botToken: '',
      chatId: ''
    },
    webhook: {
      enabled: false,
      url: ''
    }
  }
};

export class SettingsManager {
  private static instance: SettingsManager;
  private settings: MojoMatrixSettings;
  private configPath: string;

  private constructor() {
    const appData = process.env.APPDATA || (process.platform === 'darwin' ? path.join(os.homedir(), 'Library', 'Application Support') : path.join(os.homedir(), '.config'));
    const dir = path.join(appData, 'MojoMatrix');
    fs.mkdirSync(dir, { recursive: true });
    this.configPath = path.join(dir, 'settings.json');

    if (fs.existsSync(this.configPath)) {
      try {
        const raw = fs.readFileSync(this.configPath, 'utf8');
        this.settings = { ...defaultSettings, ...JSON.parse(raw) };
      } catch {
        this.settings = { ...defaultSettings };
      }
    } else {
      this.settings = { ...defaultSettings };
      this.save();
    }

    fs.mkdirSync(this.settings.workDir, { recursive: true });
  }

  public static get(): SettingsManager {
    if (!SettingsManager.instance) {
      SettingsManager.instance = new SettingsManager();
    }
    return SettingsManager.instance;
  }

  public getAll(): MojoMatrixSettings {
    return { ...this.settings };
  }

  public update(patch: Partial<MojoMatrixSettings>): MojoMatrixSettings {
    this.settings = { ...this.settings, ...patch };
    this.save();
    return this.getAll();
  }

  public getDatabasePath(): string {
    return path.join(path.dirname(this.configPath), 'mojomatrix.db');
  }

  public save(): void {
    fs.writeFileSync(this.configPath, JSON.stringify(this.settings, null, 2), 'utf8');
  }
}
