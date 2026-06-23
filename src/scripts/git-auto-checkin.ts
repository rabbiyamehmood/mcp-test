/**
 * GitHub Auto-Checkin Module
 * 
 * Automatically commits and pushes test results to GitHub after each test run.
 * Creates a new branch per test run for isolated history.
 */

import { execSync } from "child_process";
import { existsSync } from "fs";
import { resolve } from "path";
import { loadSettings } from "../core/config.js";
import { logger } from "../core/logger.js";

interface CheckinResult {
  testName: string;
  status: string;
  branch: string | null;
  committed: boolean;
  pushed: boolean;
  error: string | null;
}

export class GitAutoCheckin {
  private repoPath: string;
  private originalBranch: string | null = null;
  private settings = loadSettings();

  constructor(repoPath: string = ".") {
    this.repoPath = resolve(repoPath);
  }

  private runGit(...args: string[]): { ok: boolean; output: string } {
    try {
      const output = execSync(`git ${args.map((a) => `"${a}"`).join(" ")}`, {
        cwd: this.repoPath,
        encoding: "utf-8",
        timeout: 30000,
        stdio: ["pipe", "pipe", "pipe"],
      });
      return { ok: true, output: output.trim() };
    } catch (err: any) {
      return { ok: false, output: err.stderr?.trim() || err.message };
    }
  }

  getCurrentBranch(): string {
    const { ok, output } = this.runGit("branch", "--show-current");
    return ok ? output : "main";
  }

  createCheckinBranch(testName: string): string {
    this.originalBranch = this.getCurrentBranch();
    const timestamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
    const sanitized = testName.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 30);
    const branchName = `${this.settings.github.branchPrefix}${sanitized}-${timestamp}`;
    
    const { ok } = this.runGit("checkout", "-b", branchName);
    if (!ok) {
      logger.warn(`Could not create branch ${branchName}, using current`);
      return this.originalBranch || branchName;
    }
    logger.info(`Created branch: ${branchName}`);
    return branchName;
  }

  stageAll(): boolean {
    const { ok } = this.runGit("add", "-A");
    if (!ok) logger.warn("Failed to stage files");
    return ok;
  }

  commit(testName: string, status: string): boolean {
    const timestamp = new Date().toISOString();
    const message = this.settings.github.commitMessageTemplate
      .replace("{testName}", testName)
      .replace("{status}", status)
      .replace("{timestamp}", timestamp);
    
    const { ok } = this.runGit("commit", "-m", message);
    if (!ok) {
      // Nothing to commit is not an error
      const { output } = this.runGit("status", "--short");
      if (!output.trim()) {
        logger.info("Nothing to commit, working tree clean");
        return true;
      }
      logger.warn("Failed to commit");
      return false;
    }
    logger.info(`Committed: ${message}`);
    return true;
  }

  push(branch: string): boolean {
    const { ok } = this.runGit("push", "-u", "origin", branch);
    if (!ok) {
      logger.warn("Failed to push. Check remote URL and authentication.");
      return false;
    }
    logger.info(`Pushed to origin/${branch}`);
    return true;
  }

  autoCheckin(testName: string, status: string): CheckinResult {
    const result: CheckinResult = {
      testName,
      status,
      branch: null,
      committed: false,
      pushed: false,
      error: null,
    };

    try {
      // Step 1: Create branch
      const branch = this.createCheckinBranch(testName);
      result.branch = branch;

      // Step 2: Stage files
      if (!this.stageAll()) {
        result.error = "Failed to stage files";
        return result;
      }

      // Step 3: Commit
      if (!this.commit(testName, status)) {
        result.error = "Failed to commit";
        return result;
      }
      result.committed = true;

      // Step 4: Push
      if (!this.push(branch)) {
        result.error = "Push failed (remote may not exist or auth needed)";
        return result;
      }
      result.pushed = true;

      logger.info(`✅ Auto checkin complete: ${branch}`);
    } catch (err: any) {
      result.error = err.message;
      logger.error("Auto checkin error:", err.message);
    }

    return result;
  }

  checkoutOriginal() {
    if (this.originalBranch) {
      this.runGit("checkout", this.originalBranch);
      logger.info(`Switched back to ${this.originalBranch}`);
    }
  }
}
