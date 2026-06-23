import { appendFileSync, mkdirSync, existsSync } from "fs";
import { resolve } from "path";
import { loadSettings } from "./config.js";

const LOG_DIR = resolve("./logs");

if (!existsSync(LOG_DIR)) {
  mkdirSync(LOG_DIR, { recursive: true });
}

type LogLevel = "debug" | "info" | "warn" | "error";

const LEVEL_VALUES: Record<LogLevel, number> = {
  debug: 0,
  info: 1,
  warn: 2,
  error: 3,
};

function getMinLevel(): number {
  try {
    const cfg = loadSettings();
    return LEVEL_VALUES[cfg.logging.level as LogLevel] ?? 1;
  } catch {
    return LEVEL_VALUES.info;
  }
}

function formatTimestamp(): string {
  return new Date().toISOString();
}

function log(level: LogLevel, ...args: unknown[]) {
  if (LEVEL_VALUES[level] < getMinLevel()) return;
  const msg = args.map((a) => (typeof a === "object" ? JSON.stringify(a, null, 2) : String(a))).join(" ");
  const line = `[${formatTimestamp()}] [${level.toUpperCase()}] ${msg}\n`;
  console.log(line.trimEnd());
  try {
    appendFileSync(resolve(LOG_DIR, `${new Date().toISOString().slice(0, 10)}.log`), line, "utf-8");
  } catch {
    // ignore write errors
  }
}

export const logger = {
  debug: (...args: unknown[]) => log("debug", ...args),
  info: (...args: unknown[]) => log("info", ...args),
  warn: (...args: unknown[]) => log("warn", ...args),
  error: (...args: unknown[]) => log("error", ...args),
};
