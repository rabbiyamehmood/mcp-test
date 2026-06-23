/**
 * Test Runner — Entry point to run tests directly (without MCP server)
 * 
 * Usage: npx tsx src/runner.ts
 *        npm run dev
 */

import { BrowserManager } from "./core/browser-manager.js";
import { LocatorHealer } from "./healing/locator-healer.js";
import { GitAutoCheckin } from "./scripts/git-auto-checkin.js";
import { logger } from "./core/logger.js";
import { googleSearchTest } from "./tests/google-search.js";
import type { TestCase, TestStep } from "./tests/types.js";

class TestRunner {
  private browserManager = new BrowserManager();
  private healer = new LocatorHealer();
  private gitCheckin = new GitAutoCheckin();

  async run(testCase: TestCase) {
    logger.info("=".repeat(60));
    logger.info(`🧪 Running Test: ${testCase.name}`);
    logger.info(`📝 Description: ${testCase.description}`);
    logger.info(`📋 Steps: ${testCase.steps.length}`);
    logger.info("=".repeat(60));

    const page = await this.browserManager.getPage();
    const results: Array<{ step: number; action: string; status: string; error?: string }> = [];
    let overallStatus = "passed";

    for (const step of testCase.steps) {
      logger.info(`\n--- Step ${step.step}: ${step.action} — ${step.description} ---`);
      try {
        await this.executeStep(page, step);
        results.push({ step: step.step, action: step.action, status: "passed" });
        logger.info(`  ✅ Step ${step.step} passed`);
      } catch (err: any) {
        results.push({ step: step.step, action: step.action, status: "failed", error: err.message });
        overallStatus = "failed";
        logger.error(`  ❌ Step ${step.step} failed: ${err.message}`);

        // Try self-healing for selector-based steps
        if (step.selector && step.elementInfo) {
          logger.info(`  🔍 Attempting self-heal for selector: ${step.selector}`);
          const healed = await this.healer.healLocator(page, step.selector, step.elementInfo);
          if (healed) {
            logger.info(`  ✅ Self-healed! Retrying step with: ${healed}`);
            try {
              const retryStep = { ...step, selector: healed };
              await this.executeStep(page, retryStep);
              results[results.length - 1].status = "healed";
              overallStatus = overallStatus === "passed" ? "passed" : "healed";
              logger.info(`  ✅ Step ${step.step} passed after self-heal`);
            } catch (retryErr: any) {
              logger.error(`  ❌ Step ${step.step} still failed after self-heal: ${retryErr.message}`);
            }
          }
        }

        // Screenshot on failure
        await page
          .screenshot({ path: `./logs/failure-${testCase.name}-step${step.step}.png`, fullPage: true })
          .catch(() => {});
        break; // Stop on failure
      }
    }

    // Summary
    logger.info("\n" + "=".repeat(60));
    logger.info(`📊 Test Complete: ${testCase.name}`);
    logger.info(`🏁 Status: ${overallStatus.toUpperCase()}`);
    logger.info(`🔧 Healing Summary: ${JSON.stringify(this.healer.getSummary(), null, 2)}`);
    logger.info("=".repeat(60));

    // Auto checkin
    if (overallStatus !== "passed" || this.gitCheckin["settings"].github.checkinOnFailure) {
      logger.info("\n📤 Running GitHub auto checkin...");
      const checkinResult = this.gitCheckin.autoCheckin(testCase.name, overallStatus);
      logger.info(`📤 Checkin: ${JSON.stringify(checkinResult, null, 2)}`);
    }

    await this.browserManager.close();
    return { testName: testCase.name, status: overallStatus, results, healing: this.healer.getSummary() };
  }

  private async executeStep(page: any, step: TestStep) {
    switch (step.action) {
      case "navigate":
        await page.goto(step.url, { waitUntil: "load", timeout: 30000 });
        break;
      case "click":
        await page.click(step.selector);
        break;
      case "type":
      case "fill":
        await page.fill(step.selector, step.text);
        break;
      case "get_text":
        await page.textContent(step.selector);
        break;
      case "wait_for_selector":
        await page.waitForSelector(step.selector, { timeout: step.timeout || 10000 });
        break;
      case "screenshot":
        await page.screenshot({ path: `./logs/${step.filename || "screenshot.png"}`, fullPage: true });
        break;
      case "press_key":
        await page.keyboard.press(step.key);
        break;
      default:
        throw new Error(`Unknown action: ${step.action}`);
    }
  }
}

// ── Run if executed directly ──
const isMain = process.argv[1]?.endsWith("runner.ts") || process.argv[1]?.endsWith("runner.js");
if (isMain) {
  // Choose test based on command line argument
  const testArg = process.argv[2]?.toLowerCase();
  let selectedTest = googleSearchTest;
  
  if (testArg === "sauce" || testArg === "cart" || testArg === "addtocart") {
    const { addToCartTest } = await import("./tests/sauce-demo.js");
    selectedTest = addToCartTest;
    logger.info("🛒 Selected: Sauce Demo - Add to Cart test");
  } else if (testArg === "multi") {
    const { multiItemCartTest } = await import("./tests/sauce-demo.js");
    selectedTest = multiItemCartTest;
    logger.info("🛒 Selected: Sauce Demo - Multi-Item test");
  }

  const runner = new TestRunner();
  runner.run(selectedTest).catch((err) => {
    logger.error("Runner failed:", err);
    process.exit(1);
  });
}

export { TestRunner };
