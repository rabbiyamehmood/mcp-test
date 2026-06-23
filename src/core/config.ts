import { readFileSync, existsSync } from "fs";
import { resolve } from "path";

export interface Settings {
  project: string;
  version: string;
  ai: {
    provider: "auto" | "claude" | "deepseek";
    models: {
      claude: { apiKeyEnvVar: string; model: string; maxTokens: number; temperature: number };
      deepseek: { apiKeyEnvVar: string; model: string; maxTokens: number; temperature: number };
    };
  };
  browser: {
    headless: boolean;
    slowMo: number;
    viewport: { width: number; height: number };
    timeout: number;
    defaultBrowser: "chromium" | "firefox" | "webkit";
  };
  selfHealing: {
    enabled: boolean;
    maxRetries: number;
    alternativeStrategies: string[];
    screenshotOnHeal: boolean;
    logHealingActions: boolean;
  };
  github: {
    autoCheckin: boolean;
    remoteUrl: string;
    branchPrefix: string;
    commitMessageTemplate: string;
    checkinOnFailure: boolean;
    filesToTrack: string[];
  };
  logging: {
    level: string;
    outputDir: string;
    screenshotOnFailure: boolean;
    screenshotOnHeal: boolean;
  };
}

const CONFIG_PATH = resolve("./config/settings.json");

let _cachedSettings: Settings | null = null;

export function loadSettings(): Settings {
  if (_cachedSettings) return _cachedSettings;

  if (!existsSync(CONFIG_PATH)) {
    throw new Error(
      `Config file not found at ${CONFIG_PATH}. Create it from config/settings.json`
    );
  }

  const raw = readFileSync(CONFIG_PATH, "utf-8");
  _cachedSettings = JSON.parse(raw) as Settings;
  return _cachedSettings;
}

export function reloadSettings(): Settings {
  _cachedSettings = null;
  return loadSettings();
}
