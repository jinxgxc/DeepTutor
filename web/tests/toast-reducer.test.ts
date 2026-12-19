import test from "node:test";
import assert from "node:assert/strict";

import {
  DEFAULT_TOAST_DURATION,
  MAX_TOASTS,
  nextToastId,
  toastReducer,
  type ToastItem,
} from "../lib/toast-reducer";

function makeToast(id: string, message = "msg"): ToastItem {
  return { id, kind: "info", message, duration: DEFAULT_TOAST_DURATION };
}

test("add appends a toast", () => {
  const state = toastReducer([], { type: "add", toast: makeToast("a") });
  assert.equal(state.length, 1);
  assert.equal(state[0].id, "a");
});

test("add de-dupes by id (keeps newest)", () => {
  let state = toastReducer([], { type: "add", toast: makeToast("a", "first") });
  state = toastReducer(state, { type: "add", toast: makeToast("a", "second") });
  assert.equal(state.length, 1);
  assert.equal(state[0].message, "second");
});

test("add caps the stack at MAX_TOASTS, dropping oldest", () => {
  let state: ToastItem[] = [];
  for (let i = 0; i < MAX_TOASTS + 2; i++) {
    state = toastReducer(state, { type: "add", toast: makeToast(`t${i}`) });
  }
  assert.equal(state.length, MAX_TOASTS);
  // Oldest (t0, t1) dropped; newest retained.
  assert.equal(state[0].id, "t2");
  assert.equal(state[state.length - 1].id, `t${MAX_TOASTS + 1}`);
});

test("dismiss removes the matching toast only", () => {
  let state = toastReducer([], { type: "add", toast: makeToast("a") });
  state = toastReducer(state, { type: "add", toast: makeToast("b") });
  state = toastReducer(state, { type: "dismiss", id: "a" });
  assert.equal(state.length, 1);
  assert.equal(state[0].id, "b");
});

test("clear empties the stack", () => {
  let state = toastReducer([], { type: "add", toast: makeToast("a") });
  state = toastReducer(state, { type: "clear" });
  assert.deepEqual(state, []);
});

test("nextToastId returns unique, prefixed ids", () => {
  const a = nextToastId();
  const b = nextToastId();
  assert.match(a, /^toast-/);
  assert.notEqual(a, b);
});
