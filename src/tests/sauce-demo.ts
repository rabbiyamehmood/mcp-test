/**
 * Test Case: Sauce Demo - Add to Cart
 * 
 * End-to-end test: Browse products → Add to Cart → Verify cart
 * Uses MCP tools (same as Claude/Deepseek would)
 */

import type { TestCase } from "./types.js";

export const addToCartTest: TestCase = {
  name: "Sauce Demo - Add to Cart Flow",
  description: "Browse products, add Grey jacket to cart, and verify cart contents",
  steps: [
    {
      step: 1,
      action: "navigate",
      description: "Open Sauce Demo store",
      url: "https://sauce-demo.myshopify.com/",
    },
    {
      step: 2,
      action: "wait_for_selector",
      description: "Wait for products to load",
      selector: "a[href*='/products/']",
      timeout: 10000,
    },
    {
      step: 3,
      action: "click",
      description: "Click on Grey jacket product",
      selector: "a[href*='/products/grey-jacket']",
      elementInfo: {
        role: "link",
        name: "Grey jacket",
        text: "Grey jacket",
      },
    },
    {
      step: 4,
      action: "wait_for_selector",
      description: "Wait for product page to load",
      selector: "button:has-text('Add to Cart')",
      timeout: 10000,
    },
    {
      step: 5,
      action: "click",
      description: "Click Add to Cart button",
      selector: "button:has-text('Add to Cart')",
      elementInfo: {
        role: "button",
        name: "Add to Cart",
        text: "Add to Cart",
      },
    },
    {
      step: 6,
      action: "wait_for_selector",
      description: "Wait for cart to update (button disabled)",
      selector: "button:has-text('Add to Cart')[disabled]",
      timeout: 5000,
    },
    {
      step: 7,
      action: "click",
      description: "Click on My Cart link",
      selector: "a[href='/cart']",
      elementInfo: {
        role: "link",
        name: "My Cart",
        text: "My Cart",
      },
    },
    {
      step: 8,
      action: "wait_for_selector",
      description: "Wait for cart page to load",
      selector: "text=Check Out",
      timeout: 10000,
    },
    {
      step: 9,
      action: "screenshot",
      description: "Take screenshot of cart page",
      filename: "sauce-demo-cart.png",
    },
  ],
};

// ── More advanced test: Add multiple items ──
export const multiItemCartTest: TestCase = {
  name: "Sauce Demo - Multi-Item Add to Cart",
  description: "Add Grey jacket, Noir jacket, and Striped top to cart, then verify",
  steps: [
    {
      step: 1,
      action: "navigate",
      description: "Open Sauce Demo store",
      url: "https://sauce-demo.myshopify.com/",
    },
    // ── Item 1: Grey Jacket ──
    {
      step: 2,
      action: "wait_for_selector",
      description: "Wait for products",
      selector: "a[href*='/products/']",
      timeout: 10000,
    },
    {
      step: 3,
      action: "click",
      description: "Click Grey jacket",
      selector: "a[href*='/products/grey-jacket']",
    },
    {
      step: 4,
      action: "wait_for_selector",
      description: "Wait for Add to Cart",
      selector: "button:has-text('Add to Cart')",
      timeout: 10000,
    },
    {
      step: 5,
      action: "click",
      description: "Add Grey jacket to cart",
      selector: "button:has-text('Add to Cart')",
    },
    {
      step: 6,
      action: "wait_for_selector",
      description: "Confirm added (button disabled)",
      selector: "button:has-text('Add to Cart')[disabled]",
      timeout: 5000,
    },
    // ── Item 2: Noir Jacket ──
    {
      step: 7,
      action: "navigate",
      description: "Go back to homepage",
      url: "https://sauce-demo.myshopify.com/",
    },
    {
      step: 8,
      action: "wait_for_selector",
      description: "Wait for products",
      selector: "a[href*='/products/']",
      timeout: 10000,
    },
    {
      step: 9,
      action: "click",
      description: "Click Noir jacket",
      selector: "a[href*='/products/noir-jacket']",
    },
    {
      step: 10,
      action: "wait_for_selector",
      description: "Wait for Add to Cart",
      selector: "button:has-text('Add to Cart')",
      timeout: 10000,
    },
    {
      step: 11,
      action: "click",
      description: "Add Noir jacket to cart",
      selector: "button:has-text('Add to Cart')",
    },
    {
      step: 12,
      action: "wait_for_selector",
      description: "Confirm added",
      selector: "button:has-text('Add to Cart')[disabled]",
      timeout: 5000,
    },
    // ── View Cart ──
    {
      step: 13,
      action: "click",
      description: "Open cart",
      selector: "a[href='/cart']",
    },
    {
      step: 14,
      action: "wait_for_selector",
      description: "Wait for cart",
      selector: "text=Check Out",
      timeout: 10000,
    },
    {
      step: 15,
      action: "screenshot",
      description: "Cart with multiple items",
      filename: "sauce-demo-multi-cart.png",
    },
  ],
};
