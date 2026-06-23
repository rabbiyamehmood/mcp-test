/**
 * Browser Manager
 * Manages Playwright browser lifecycle (launch, page, close)
 */

import { chromium, firefox, webkit, type Browser, type BrowserContext, type Page } from "playwright";
import { loadSettings } from "./config.js";
import { logger } from "./logger.js";

export class BrowserManager {
  private browser: Browser | null = null;
  private context: BrowserContext | null = null;
  private page: Page | null = null;
  private settings = loadSettings();

  async getBrowser(): Promise<Browser> {
    if (!this.browser || !this.browser.isConnected()) {
      const browserType = this.settings.browser.defaultBrowser;
      logger.info(`Launching ${browserType} (headless=${this.settings.browser.headless})`);

      switch (browserType) {
        case "firefox":
          this.browser = await firefox.launch({
            headless: this.settings.browser.headless,
            slowMo: this.settings.browser.slowMo,
          });
          break;
        case "webkit":
          this.browser = await webkit.launch({
            headless: this.settings.browser.headless,
            slowMo: this.settings.browser.slowMo,
          });
          break;
        default:
          this.browser = await chromium.launch({
            headless: this.settings.browser.headless,
            slowMo: this.settings.browser.slowMo,
          });
      }
    }
    return this.browser;
  }

  async getContext(): Promise<BrowserContext> {
    if (!this.context) {
      const browser = await this.getBrowser();
      this.context = await browser.newContext({
        viewport: this.settings.browser.viewport,
      });
    }
    return this.context;
  }

  async getPage(): Promise<Page> {
    if (!this.page || this.page.isClosed()) {
      const context = await this.getContext();
      this.page = await context.newPage();
      this.page.setDefaultTimeout(this.settings.browser.timeout);
    }
    return this.page;
  }

  async close() {
    if (this.browser) {
      await this.browser.close().catch(() => {});
      this.browser = null;
      this.context = null;
      this.page = null;
      logger.info("Browser closed");
    }
  }
}
