/**
 * MCP Server - Connects Claude/Deepseek AI to browser automation
 * 
 * This server implements the Model Context Protocol so that AI
 * assistants (Claude, Deepseek) can control browser tests via
 * standard MCP tools.
 */

import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
  ErrorCode,
  McpError,
} from "@modelcontextprotocol/sdk/types.js";
import { BrowserManager } from "../core/browser-manager.js";
import { LocatorHealer } from "../healing/locator-healer.js";
import { GitAutoCheckin } from "../scripts/git-auto-checkin.js";
import { loadSettings } from "../core/config.js";
import { logger } from "../core/logger.js";

export class McpTestServer {
  private server: Server;
  private browserManager: BrowserManager;
  private healer: LocatorHealer;
  private gitCheckin: GitAutoCheckin;
  private settings = loadSettings();

  constructor() {
    this.server = new Server(
      { name: "mcp-test-automation", version: "2.0.0" },
      { capabilities: { tools: {} } }
    );

    this.browserManager = new BrowserManager();
    this.healer = new LocatorHealer();
    this.gitCheckin = new GitAutoCheckin();
    this.setupHandlers();
  }

  private setupHandlers() {
    // ── List available tools ──
    this.server.setRequestHandler(ListToolsRequestSchema, async () => ({
      tools: [
        {
          name: "navigate",
          description: "Navigate to a URL",
          inputSchema: {
            type: "object",
            properties: { url: { type: "string", description: "The URL to navigate to" } },
            required: ["url"],
          },
        },
        {
          name: "click",
          description: "Click an element using a locator",
          inputSchema: {
            type: "object",
            properties: {
              selector: { type: "string", description: "CSS selector or Playwright locator" },
              elementInfo: {
                type: "object",
                description: "Optional element attributes for self-healing (role, name, text, placeholder, label, testId)",
                properties: {
                  role: { type: "string" },
                  name: { type: "string" },
                  text: { type: "string" },
                  placeholder: { type: "string" },
                  label: { type: "string" },
                  testId: { type: "string" },
                },
              },
            },
            required: ["selector"],
          },
        },
        {
          name: "type",
          description: "Type text into an element",
          inputSchema: {
            type: "object",
            properties: {
              selector: { type: "string", description: "CSS selector" },
              text: { type: "string", description: "Text to type" },
              elementInfo: { type: "object", description: "Optional element attributes for self-healing" },
            },
            required: ["selector", "text"],
          },
        },
        {
          name: "fill",
          description: "Fill a form field",
          inputSchema: {
            type: "object",
            properties: {
              selector: { type: "string" },
              text: { type: "string" },
              elementInfo: { type: "object" },
            },
            required: ["selector", "text"],
          },
        },
        {
          name: "get_text",
          description: "Get text content of an element",
          inputSchema: {
            type: "object",
            properties: {
              selector: { type: "string" },
              elementInfo: { type: "object" },
            },
            required: ["selector"],
          },
        },
        {
          name: "wait_for_selector",
          description: "Wait for an element to appear",
          inputSchema: {
            type: "object",
            properties: {
              selector: { type: "string" },
              timeout: { type: "number", description: "Timeout in ms (default 5000)" },
              elementInfo: { type: "object" },
            },
            required: ["selector"],
          },
        },
        {
          name: "screenshot",
          description: "Take a screenshot of the current page",
          inputSchema: {
            type: "object",
            properties: {
              filename: { type: "string", description: "Screenshot filename (saved in logs/)" },
            },
          },
        },
        {
          name: "press_key",
          description: "Press a keyboard key",
          inputSchema: {
            type: "object",
            properties: { key: { type: "string", description: "Key to press (e.g., Enter, Tab)" } },
            required: ["key"],
          },
        },
        {
          name: "run_test",
          description: "Execute a full test case definition",
          inputSchema: {
            type: "object",
            properties: {
              testName: { type: "string", description: "Name of the test" },
              steps: {
                type: "array",
                items: { type: "object" },
                description: "Array of test steps",
              },
            },
            required: ["testName", "steps"],
          },
        },
        {
          name: "auto_checkin",
          description: "Commit and push test results to GitHub",
          inputSchema: {
            type: "object",
            properties: {
              testName: { type: "string" },
              status: { type: "string", enum: ["passed", "failed", "partial"] },
            },
            required: ["testName", "status"],
          },
        },
        {
          name: "get_healing_summary",
          description: "Get summary of all self-healing actions in this session",
          inputSchema: { type: "object", properties: {} },
        },
      ],
    }));

    // ── Handle tool calls ──
    this.server.setRequestHandler(CallToolRequestSchema, async (request) => {
      const { name, arguments: args } = request.params;

      try {
        switch (name) {
          case "navigate":
            return await this.handleNavigate(args);
          case "click":
            return await this.handleClick(args);
          case "type":
            return await this.handleType(args);
          case "fill":
            return await this.handleFill(args);
          case "get_text":
            return await this.handleGetText(args);
          case "wait_for_selector":
            return await this.handleWaitForSelector(args);
          case "screenshot":
            return await this.handleScreenshot(args);
          case "press_key":
            return await this.handlePressKey(args);
          case "run_test":
            return await this.handleRunTest(args);
          case "auto_checkin":
            return await this.handleAutoCheckin(args);
          case "get_healing_summary":
            return await this.handleGetHealingSummary();
          default:
            throw new McpError(ErrorCode.MethodNotFound, `Unknown tool: ${name}`);
        }
      } catch (error: any) {
        logger.error(`Tool ${name} failed:`, error.message);
        return {
          content: [{ type: "text", text: `Error: ${error.message}` }],
          isError: true,
        };
      }
    });
  }

  private async getPage() {
    return this.browserManager.getPage();
  }

  // ── Tool implementations ──

  private async handleNavigate(args: any) {
    const page = await this.getPage();
    await page.goto(args.url, { waitUntil: "networkidle", timeout: this.settings.browser.timeout });
    logger.info(`Navigated to ${args.url}`);
    return { content: [{ type: "text", text: `Navigated to ${args.url}` }] };
  }

  private async handleClick(args: any) {
    const page = await this.getPage();
    const elementInfo = args.elementInfo || {};
    try {
      await page.click(args.selector, { timeout: this.settings.browser.timeout });
      logger.info(`Clicked: ${args.selector}`);
      return { content: [{ type: "text", text: `Clicked: ${args.selector}` }] };
    } catch (err) {
      if (this.settings.selfHealing.enabled) {
        const healed = await this.healer.healLocator(page, args.selector, elementInfo);
        if (healed) {
          logger.info(`Self-healed click: ${args.selector} → ${healed}`);
          return { content: [{ type: "text", text: `Self-healed! Used: ${healed}` }] };
        }
      }
      throw err;
    }
  }

  private async handleType(args: any) {
    const page = await this.getPage();
    const elementInfo = args.elementInfo || {};
    try {
      await page.fill(args.selector, args.text, { timeout: this.settings.browser.timeout });
      logger.info(`Typed into: ${args.selector}`);
      return { content: [{ type: "text", text: `Typed into: ${args.selector}` }] };
    } catch (err) {
      if (this.settings.selfHealing.enabled) {
        const healed = await this.healer.healLocator(page, args.selector, elementInfo);
        if (healed) {
          await page.fill(healed, args.text);
          logger.info(`Self-healed type: ${args.selector} → ${healed}`);
          return { content: [{ type: "text", text: `Self-healed! Used: ${healed}` }] };
        }
      }
      throw err;
    }
  }

  private async handleFill(args: any) {
    return this.handleType(args);
  }

  private async handleGetText(args: any) {
    const page = await this.getPage();
    const elementInfo = args.elementInfo || {};
    try {
      const text = await page.textContent(args.selector, { timeout: 5000 });
      return { content: [{ type: "text", text: text || "" }] };
    } catch (err) {
      if (this.settings.selfHealing.enabled) {
        const healed = await this.healer.healLocator(page, args.selector, elementInfo);
        if (healed) {
          const text = await page.textContent(healed);
          return { content: [{ type: "text", text: text || "" }] };
        }
      }
      throw err;
    }
  }

  private async handleWaitForSelector(args: any) {
    const page = await this.getPage();
    const timeout = args.timeout || 5000;
    await page.waitForSelector(args.selector, { timeout });
    logger.info(`Selector appeared: ${args.selector}`);
    return { content: [{ type: "text", text: `Selector found: ${args.selector}` }] };
  }

  private async handleScreenshot(args: any) {
    const page = await this.getPage();
    const filename = args.filename || `screenshot-${Date.now()}.png`;
    const path = `./logs/${filename}`;
    await page.screenshot({ path, fullPage: true });
    logger.info(`Screenshot saved: ${path}`);
    return { content: [{ type: "text", text: `Screenshot saved: ${path}` }] };
  }

  private async handlePressKey(args: any) {
    const page = await this.getPage();
    await page.keyboard.press(args.key);
    logger.info(`Pressed key: ${args.key}`);
    return { content: [{ type: "text", text: `Pressed: ${args.key}` }] };
  }

  private async handleRunTest(args: any) {
    const { testName, steps } = args;
    logger.info(`Running test: ${testName} (${steps.length} steps)`);
    const results: any[] = [];
    let overallStatus = "passed";

    for (const step of steps) {
      try {
        const stepResult = await this.executeStep(step);
        results.push({ step: step.step, status: "passed", action: step.action });
        logger.info(`  ✓ Step ${step.step}: ${step.action}`);
      } catch (err: any) {
        results.push({ step: step.step, status: "failed", action: step.action, error: err.message });
        overallStatus = "failed";
        logger.error(`  ✗ Step ${step.step}: ${step.action} - ${err.message}`);

        if (this.settings.logging.screenshotOnFailure) {
          await this.handleScreenshot({ filename: `failure-${testName}-step${step.step}.png` }).catch(() => {});
        }
        break; // stop on first failure
      }
    }

    // Auto checkin if enabled
    if (this.settings.github.autoCheckin) {
      await this.handleAutoCheckin({ testName, status: overallStatus }).catch((e) =>
        logger.error("Auto checkin failed:", e.message)
      );
    }

    return {
      content: [
        {
          type: "text",
          text: JSON.stringify({ testName, status: overallStatus, results, healingSummary: this.healer.getSummary() }, null, 2),
        },
      ],
    };
  }

  private async handleAutoCheckin(args: any) {
    const result = this.gitCheckin.autoCheckin(args.testName, args.status);
    const msg = result.error
      ? `Checkin completed with warnings: ${result.error}`
      : `Successfully checked in to branch ${result.branch}`;
    return { content: [{ type: "text", text: msg }] };
  }

  private async handleGetHealingSummary() {
    return {
      content: [{ type: "text", text: JSON.stringify(this.healer.getSummary(), null, 2) }],
    };
  }

  /**
   * Execute a single test step by dispatching to the right handler.
   */
  private async executeStep(step: any): Promise<any> {
    switch (step.action) {
      case "navigate":
        return this.handleNavigate(step);
      case "click":
        return this.handleClick(step);
      case "type":
      case "fill":
        return this.handleType(step);
      case "get_text":
        return this.handleGetText(step);
      case "wait_for_selector":
        return this.handleWaitForSelector(step);
      case "screenshot":
        return this.handleScreenshot(step);
      case "press_key":
        return this.handlePressKey(step);
      default:
        throw new Error(`Unknown action: ${step.action}`);
    }
  }

  // ── Start / Stop ──

  async start() {
    const transport = new StdioServerTransport();
    await this.server.connect(transport);
    logger.info("MCP Test Server running on stdio");
  }

  async stop() {
    await this.browserManager.close();
    await this.server.close();
    logger.info("MCP Test Server stopped");
  }
}
