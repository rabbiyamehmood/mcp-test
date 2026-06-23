/**
 * Test Case: DuckDuckGo Search
 * 
 * Sample test demonstrating the MCP Playwright automation flow.
 * DuckDuckGo is used to avoid CAPTCHA issues.
 */

import type { TestCase } from "./types.js";

export const googleSearchTest: TestCase = {
  name: "DuckDuckGo Search - Playwright MCP",
  description: "Search DuckDuckGo for 'Playwright MCP automation' and verify results",
  steps: [
    {
      step: 1,
      action: "navigate",
      description: "Go to DuckDuckGo homepage",
      url: "https://duckduckgo.com",
    },
    {
      step: 2,
      action: "wait_for_selector",
      description: "Wait for search box",
      selector: "#searchbox_input",
      timeout: 10000,
      elementInfo: {
        role: "combobox",
        name: "Search",
        "aria-label": "Search with DuckDuckGo",
      },
    },
    {
      step: 3,
      action: "type",
      description: "Type search query",
      selector: "#searchbox_input",
      text: "Playwright MCP automation",
      elementInfo: {
        role: "combobox",
        name: "Search",
      },
    },
    {
      step: 4,
      action: "press_key",
      description: "Press Enter to search",
      key: "Enter",
    },
    {
      step: 5,
      action: "wait_for_selector",
      description: "Wait for search results",
      selector: "article[data-testid='result']",
      timeout: 10000,
    },
    {
      step: 6,
      action: "screenshot",
      description: "Take results screenshot",
      filename: "duckduckgo-search-results.png",
    },
  ],
};
