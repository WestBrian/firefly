import assert from "node:assert/strict";
import { test } from "node:test";
import { isAgentEnterEnabled } from "./agent-enter.ts";

const cases = [
  ["development", "http://127.0.0.1:3210", true],
  ["development", "http://localhost:3210", true],
  ["development", "https://localhost:3210", true],
  ["test", "http://127.0.0.1:3210", true],
  ["production", "http://127.0.0.1:3210", false],
  ["production", "http://localhost:3210", false],
  ["development", "https://happy-animal-123.convex.cloud", false],
  ["development", "https://127.0.0.1.example.com", false],
  ["development", "http://localhost.example.com:3210", false],
  ["development", "http://[::1]:3210", false],
  ["development", "http://user@evil.test:3210/127.0.0.1", false],
  ["development", "not a url", false],
] as const;

for (const [nodeEnv, convexUrl, expected] of cases) {
  void test(`${nodeEnv} ${convexUrl} -> ${expected}`, () => {
    assert.equal(isAgentEnterEnabled({ convexUrl, nodeEnv }), expected);
  });
}
