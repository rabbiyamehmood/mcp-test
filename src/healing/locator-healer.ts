/**
 * Self-Healing Locator Engine
 * 
 * When a primary locator fails, this module tries alternative strategies
 * to find the element and logs the healing action.
 * 
 * Heal Strategies (in order):
 * 1. getByRole
 * 2. getByText
 * 3. getByPlaceholder
 * 4. getByLabel
 * 5. getByTestId
 * 6. CSS selector
 * 7. XPath
 * 8. [aria-label] attribute
 */

import type { Page } from "playwright";
import { appendFileSync, mkdirSync, existsSync } from "fs";
import { resolve } from "path";
import { loadSettings } from "../core/config.js";
import { logger } from "../core/logger.js";

interface HealingRecord {
  timestamp: string;
  originalLocator: string;
  healedLocator: string | null;
  strategy: string;
  success: boolean;
}

export class LocatorHealer {
  private healingLog: HealingRecord[] = [];
  private settings = loadSettings();

  constructor() {
    const logDir = resolve("./logs");
    if (!existsSync(logDir)) {
      mkdirSync(logDir, { recursive: true });
    }
  }

  /**
   * Try to heal a broken locator by trying alternative strategies.
   * Returns the healed locator string if found, or null if all fail.
   */
  async healLocator(
    page: Page,
    originalSelector: string,
    elementInfo: Record<string, any> = {}
  ): Promise<string | null> {
    logger.info(`🔍 Healing locator: ${originalSelector}`);

    const strategies = this.buildStrategies(originalSelector, elementInfo);

    for (const strategy of strategies) {
      try {
        const locator = page.locator(strategy.selector);
        const isVisible = await locator.isVisible({ timeout: 2000 });
        if (isVisible) {
          this.record({
            timestamp: new Date().toISOString(),
            originalLocator: originalSelector,
            healedLocator: strategy.selector,
            strategy: strategy.name,
            success: true,
          });

          if (this.settings.selfHealing.screenshotOnHeal) {
            await page.screenshot({
              path: resolve(`./logs/heal-${Date.now()}.png`),
            }).catch(() => {});
          }

          logger.info(`✅ Healed using ${strategy.name}: ${strategy.selector}`);
          return strategy.selector;
        }
      } catch {
        // strategy failed, try next
      }
    }

    // All strategies failed
    this.record({
      timestamp: new Date().toISOString(),
      originalLocator: originalSelector,
      healedLocator: null,
      strategy: "all-failed",
      success: false,
    });

    logger.error(`❌ All healing strategies failed for: ${originalSelector}`);
    return null;
  }

  /**
   * Build alternative locator strategies from element info.
   */
  private buildStrategies(
    originalSelector: string,
    info: Record<string, any>
  ): Array<{ name: string; selector: string }> {
    const strategies: Array<{ name: string; selector: string }> = [];

    // 1. getByRole
    if (info.role) {
      const name = info.name ? `{ name: "${info.name}" }` : "";
      strategies.push({
        name: "role",
        selector: name ? `role=${info.role}[name="${info.name}"]` : `role=${info.role}`,
      });
    }

    // 2. getByText
    if (info.text) {
      strategies.push({ name: "text", selector: `text=${info.text}` });
    }

    // 3. getByPlaceholder
    if (info.placeholder) {
      strategies.push({ name: "placeholder", selector: `placeholder=${info.placeholder}` });
    }

    // 4. getByLabel
    if (info.label) {
      strategies.push({ name: "label", selector: `label=${info.label}` });
    }

    // 5. getByTestId
    if (info.testId) {
      strategies.push({ name: "testId", selector: `data-testid=${info.testId}` });
    }

    // 6. [aria-label]
    if (info["aria-label"]) {
      strategies.push({ name: "aria-label", selector: `[aria-label="${info["aria-label"]}"]` });
    }

    // 7. Try the original as CSS
    strategies.push({ name: "css (original)", selector: originalSelector });

    // 8. Try common CSS alternatives
    const cssAlternatives = this.generateCssAlternatives(originalSelector);
    for (const alt of cssAlternatives) {
      strategies.push({ name: "css-alternative", selector: alt });
    }

    return strategies;
  }

  /**
   * Generate CSS selector alternatives (e.g., from textarea[name='q'] → input[name='q'])
   */
  private generateCssAlternatives(selector: string): string[] {
    const alts: string[] = [];

    // textarea ↔ input
    if (selector.includes("textarea")) {
      alts.push(selector.replace("textarea", "input"));
    } else if (selector.includes("input")) {
      alts.push(selector.replace("input", "textarea"));
    }

    // Add attribute-based alternatives
    const attrMatch = selector.match(/\[(\w+)=['"]([^'"]+)['"]\]/);
    if (attrMatch) {
      const [, attr, value] = attrMatch;
      // Try title attribute
      alts.push(selector.replace(`[${attr}='${value}']`, `[title='${value}']`));
      // Try aria-label
      alts.push(selector.replace(`[${attr}='${value}']`, `[aria-label='${value}']`));
    }

    return alts;
  }

  private record(record: HealingRecord) {
    this.healingLog.push(record);
    this.flushLog();
  }

  private flushLog() {
    try {
      appendFileSync(
        resolve("./logs/healing-log.json"),
        JSON.stringify(this.healingLog[this.healingLog.length - 1], null, 2) + ",\n",
        "utf-8"
      );
    } catch {
      // ignore
    }
  }

  /** Get summary statistics of healing actions */
  getSummary(): Record<string, any> {
    const total = this.healingLog.length;
    const succeeded = this.healingLog.filter((r) => r.success).length;
    return {
      totalHeals: total,
      successfulHeals: succeeded,
      failedHeals: total - succeeded,
      successRate: total > 0 ? `${((succeeded / total) * 100).toFixed(1)}%` : "N/A",
      records: this.healingLog,
    };
  }
}
