import test from "node:test";
import assert from "node:assert/strict";

import {
  fuzzyMatch,
  filterCommands,
  groupCommands,
  type CommandItem,
} from "../lib/command-filter";

test("fuzzyMatch: empty query matches anything", () => {
  assert.equal(fuzzyMatch("", "Knowledge"), true);
  assert.equal(fuzzyMatch("   ", "Knowledge"), true);
});

test("fuzzyMatch: subsequence match (case-insensitive)", () => {
  assert.equal(fuzzyMatch("kn", "Knowledge"), true);
  assert.equal(fuzzyMatch("KNW", "Knowledge"), true); // k..n..(o)..w -> subsequence
  assert.equal(fuzzyMatch("cowr", "Co-Writer"), true);
});

test("fuzzyMatch: rejects out-of-order or absent chars", () => {
  assert.equal(fuzzyMatch("zx", "Knowledge"), false);
  assert.equal(fuzzyMatch("egdelwonk", "Knowledge"), false); // reversed
});

function items(): CommandItem<string>[] {
  return [
    { id: "chat", label: "Chat", group: "Navigation", payload: "/chat" },
    { id: "book", label: "Book", group: "Navigation", payload: "/book" },
    {
      id: "kb",
      label: "Knowledge",
      keywords: "rag docs",
      group: "Navigation",
      payload: "/knowledge",
    },
    { id: "newchat", label: "New chat", group: "Actions" },
  ];
}

test("filterCommands: empty query returns all in order", () => {
  const result = filterCommands(items(), "");
  assert.equal(result.length, 4);
  assert.equal(result[0].id, "chat");
});

test("filterCommands: matches on label", () => {
  const result = filterCommands(items(), "book");
  assert.deepEqual(
    result.map((r) => r.id),
    ["book"],
  );
});

test("filterCommands: matches on keywords", () => {
  const result = filterCommands(items(), "rag");
  assert.deepEqual(
    result.map((r) => r.id),
    ["kb"],
  );
});

test("filterCommands: no matches returns empty", () => {
  assert.deepEqual(filterCommands(items(), "zzzz"), []);
});

test("groupCommands: preserves first-seen group order", () => {
  const groups = groupCommands(items());
  assert.deepEqual(
    groups.map((g) => g.group),
    ["Navigation", "Actions"],
  );
  assert.equal(groups[0].items.length, 3);
  assert.equal(groups[1].items.length, 1);
});
