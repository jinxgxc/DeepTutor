import test from "node:test";
import assert from "node:assert/strict";

import { isNearBottom, NEAR_BOTTOM_THRESHOLD } from "../lib/chat-scroll";

test("isNearBottom: true when scrolled to the exact bottom", () => {
  // scrollHeight 1000, clientHeight 400 -> max scrollTop 600
  assert.equal(isNearBottom(1000, 600, 400), true);
});

test("isNearBottom: true within the threshold", () => {
  // distance = 1000 - 540 - 400 = 60 (<= 80)
  assert.equal(isNearBottom(1000, 540, 400), true);
});

test("isNearBottom: true exactly at the threshold boundary", () => {
  // distance = 1000 - 520 - 400 = 80 (== threshold)
  assert.equal(isNearBottom(1000, 520, 400, NEAR_BOTTOM_THRESHOLD), true);
});

test("isNearBottom: false when scrolled up beyond the threshold", () => {
  // distance = 1000 - 519 - 400 = 81 (> 80)
  assert.equal(isNearBottom(1000, 519, 400), false);
});

test("isNearBottom: false when scrolled far up", () => {
  assert.equal(isNearBottom(2000, 0, 400), false);
});

test("isNearBottom: true for short, non-scrollable content", () => {
  // content fits the viewport: distance is negative -> near bottom
  assert.equal(isNearBottom(300, 0, 400), true);
});

test("isNearBottom: respects a custom threshold", () => {
  // distance = 1000 - 400 - 400 = 200
  assert.equal(isNearBottom(1000, 400, 400, 100), false);
  assert.equal(isNearBottom(1000, 400, 400, 250), true);
});
