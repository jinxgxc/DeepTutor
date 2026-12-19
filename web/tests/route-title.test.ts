import test from "node:test";
import assert from "node:assert/strict";

import {
  SITE_NAME,
  formatDocumentTitle,
  titleForPathname,
} from "../lib/route-title";

test("titleForPathname: exact nav routes resolve to their labels", () => {
  assert.equal(titleForPathname("/chat"), "Chat");
  assert.equal(titleForPathname("/knowledge"), "Knowledge");
  assert.equal(titleForPathname("/book"), "Book");
  assert.equal(titleForPathname("/settings"), "Settings");
});

test("titleForPathname: nested routes match the parent (longest prefix)", () => {
  assert.equal(titleForPathname("/chat/abc123"), "Chat");
  assert.equal(titleForPathname("/agents/bot-1/chat"), "TutorBot");
  assert.equal(titleForPathname("/co-writer/doc-9"), "Co-Writer");
});

test("titleForPathname: extra (non-nav) routes resolve", () => {
  assert.equal(titleForPathname("/notebook"), "Notebook");
  assert.equal(titleForPathname("/playground"), "Playground");
  assert.equal(titleForPathname("/notebook/42"), "Notebook");
});

test("titleForPathname: home and unknown routes return null", () => {
  assert.equal(titleForPathname("/"), null);
  assert.equal(titleForPathname(""), null);
  assert.equal(titleForPathname("/totally-unknown"), null);
});

test("titleForPathname: a route that is a prefix substring but not a segment does not match", () => {
  // "/booking" must NOT match "/book"
  assert.equal(titleForPathname("/booking"), null);
});

test("formatDocumentTitle: page name yields '<Page> · DeepTutor'", () => {
  assert.equal(formatDocumentTitle("Knowledge"), `Knowledge · ${SITE_NAME}`);
});

test("formatDocumentTitle: null/empty yields just the site name", () => {
  assert.equal(formatDocumentTitle(null), SITE_NAME);
  assert.equal(formatDocumentTitle(""), SITE_NAME);
  assert.equal(formatDocumentTitle("   "), SITE_NAME);
});
