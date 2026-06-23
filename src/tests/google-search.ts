/**
 * Test Case: Google Search
 * 
 * Sample test demonstrating the MCP Playwright automation flow.
 * Tests can be defined as plain objects or loaded from files.
 */

import type { TestCase } from "./types.js";

export const googleSearchTest: TestCase = {
  name: "Google Search - Playwright MCP",
  description: "Search Google for 'Playwright MCP automation' and verify results",
  steps: [
    {
      step: 1,
      action: "navigate",
      description: "Go to Google homepage",
      url: "https://www.google.com",
    },
    {
      step: 2,
      action: "wait_for_selector",
      description: "Wait for search box",
      selector: "textarea[name='q']",
      timeout: 10000,
      elementInfo: {
        role: "combobox",
        name: "Search",
        label: "Search",
        "aria-label": "Search",
      },
    },
    {
      step: 3,
      action: "type",
      description: "Type search query",
      selector: "textarea[name='q']",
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
      selector: "#search",
      timeout: 10000,
    },
    {
      step: 6,
      action: "screenshot",
      description: "Take results screenshot",
      filename: "google-search-results.png",
    },
  ],
};
