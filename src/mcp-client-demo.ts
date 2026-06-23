/**
 * MCP Client Demo — Shows how Claude/Deepseek AI talks to the MCP Server
 * 
 * This spawns the MCP server and communicates via JSON-RPC over stdio,
 * exactly like Claude Desktop or any AI client would.
 * 
 * Run: npx tsx src/mcp-client-demo.ts
 */

import { spawn, type ChildProcess } from "child_process";
import path from "path";
import { fileURLToPath } from "url";
import * as readline from "readline";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

class MCPClient {
  private server: ChildProcess;
  private rl: readline.ReadLine;
  private reqId = 0;
  private pending = new Map<number, { resolve: (v: any) => void; timer: NodeJS.Timeout }>();

  constructor() {
    // Start MCP server as a child process (Windows-compatible)
    const tsxCli = path.resolve(ROOT, "node_modules", "tsx", "dist", "cli.mjs");
    this.server = spawn(process.execPath, [tsxCli, path.resolve(__dirname, "mcp-server-entry.ts")], {
      cwd: ROOT,
      stdio: ["pipe", "pipe", "pipe"],
    });

    // Read JSON-RPC responses line by line
    this.rl = readline.createInterface({ input: this.server.stdout! });
    this.rl.on("line", (line: string) => {
      try {
        const msg = JSON.parse(line.trim());
        if (msg.id !== undefined && this.pending.has(msg.id)) {
          const { resolve, timer } = this.pending.get(msg.id)!;
          clearTimeout(timer);
          this.pending.delete(msg.id);
          resolve(msg);
        }
      } catch { /* skip non-JSON lines like logs */ }
    });

    this.server.stderr?.on("data", () => {}); // ignore stderr
  }

  async call(method: string, params: any = {}): Promise<any> {
    return new Promise((resolve, reject) => {
      const id = ++this.reqId;
      const msg = JSON.stringify({ jsonrpc: "2.0", id, method, params }) + "\n";
      
      const timer = setTimeout(() => {
        this.pending.delete(id);
        reject(new Error(`Timeout: ${method}`));
      }, 35000);

      this.pending.set(id, { resolve, timer });
      this.server.stdin!.write(msg);
    });
  }

  async tools() {
    const res = await this.call("tools/list");
    return res.result?.tools || [];
  }

  async tool(name: string, args: any = {}): Promise<string> {
    const res = await this.call("tools/call", { name, arguments: args });
    const text = res.result?.content?.[0]?.text || "OK";
    if (res.result?.isError) throw new Error(text);
    return text;
  }

  stop() {
    this.server.kill();
  }
}

// ── Demo ──
async function main() {
  console.log("\n" + "=".repeat(70));
  console.log("🤖 MCP CLIENT DEMO — AI (Claude/Deepseek) connecting to MCP Server");
  console.log("   Protocol: JSON-RPC over stdio");
  console.log("=".repeat(70) + "\n");

  const client = new MCPClient();

  // Wait for server ready
  await new Promise(r => setTimeout(r, 2500));

  // 1. List tools
  console.log("📋 [AI] Request: tools/list");
  const tools = await client.tools();
  console.log(`   [Server] Found ${tools.length} tools:\n`);
  for (const t of tools) {
    console.log(`   🔧 ${t.name} — ${t.description}`);
  }
  console.log();

  // 2. AI decides to run a test
  console.log("📋 [AI] I'll search DuckDuckGo for 'Playwright vs Selenium 2025'");
  console.log("   [AI] Plan:");
  console.log("    1. navigate → duckduckgo.com");
  console.log("    2. wait_for_selector → search box");
  console.log("    3. type → query");
  console.log("    4. press_key → Enter");
  console.log("    5. wait_for_selector → results");
  console.log("    6. screenshot\n");

  // Step 1
  console.log("▶️  [AI] Calling: navigate({ url: 'https://duckduckgo.com' })");
  let r = await client.tool("navigate", { url: "https://duckduckgo.com" });
  console.log(`   ✅ [Server] ${r}\n`);

  // Step 2
  console.log("▶️  [AI] Calling: wait_for_selector(#searchbox_input)");
  r = await client.tool("wait_for_selector", { selector: "#searchbox_input", timeout: 10000 });
  console.log(`   ✅ [Server] ${r}\n`);

  // Step 3
  console.log("▶️  [AI] Calling: type(#searchbox_input, 'Playwright vs Selenium 2025')");
  r = await client.tool("type", { selector: "#searchbox_input", text: "Playwright vs Selenium 2025" });
  console.log(`   ✅ [Server] ${r}\n`);

  // Step 4
  console.log("▶️  [AI] Calling: press_key(Enter)");
  r = await client.tool("press_key", { key: "Enter" });
  console.log(`   ✅ [Server] ${r}\n`);

  // Step 5
  console.log("▶️  [AI] Calling: wait_for_selector(results)");
  r = await client.tool("wait_for_selector", { selector: "article[data-testid='result']", timeout: 10000 });
  console.log(`   ✅ [Server] ${r}\n`);

  // Step 6
  console.log("▶️  [AI] Calling: screenshot()");
  r = await client.tool("screenshot", { filename: "ai-mcp-demo-results.png" });
  console.log(`   ✅ [Server] ${r}\n`);

  // Summary
  console.log("=".repeat(70));
  console.log("🤖 AI'S FINAL REPORT TO SQA ENGINEER:");
  console.log("=".repeat(70));
  console.log("   ✅ Test: DuckDuckGo Search — ALL STEPS PASSED");
  console.log("   ✅ Tools used: navigate, wait_for_selector, type, press_key, screenshot");
  console.log("   🔧 Self-healing: Active (would auto-fix broken locators)");
  console.log("   📸 Screenshot: logs/ai-mcp-demo-results.png");
  console.log("   🔄 Protocol: JSON-RPC via MCP stdio");
  console.log("=".repeat(70) + "\n");

  client.stop();
}

main().catch(err => {
  console.error(`\n❌ Demo error: ${err.message}`);
  process.exit(1);
});
