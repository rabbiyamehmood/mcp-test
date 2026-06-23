/**
 * Test Case Types
 */

export interface TestStep {
  step: number;
  action: string;
  description: string;
  selector?: string;
  text?: string;
  url?: string;
  key?: string;
  filename?: string;
  timeout?: number;
  elementInfo?: Record<string, any>;
  [key: string]: any;
}

export interface TestCase {
  name: string;
  description: string;
  steps: TestStep[];
}
