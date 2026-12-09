// Run: node --test utils/editor/save-ui.test.mjs (Node 23+ strips the .ts types)
import { test } from "node:test";
import assert from "node:assert/strict";
import { isSaveShortcut, sendPendingEdits, showParentAlert } from "./save-ui.ts";

const key = (over) => ({
  ctrlKey: false,
  metaKey: false,
  shiftKey: false,
  altKey: false,
  code: "KeyS",
  key: "s",
  ...over,
});

test("Ctrl+S and Cmd+S are the save shortcut, whatever the input language", () => {
  assert.equal(isSaveShortcut(key({ ctrlKey: true })), true);
  assert.equal(isSaveShortcut(key({ metaKey: true })), true);
  assert.equal(isSaveShortcut(key({ ctrlKey: true, key: "S" })), true); // Caps Lock
  assert.equal(isSaveShortcut(key({ ctrlKey: true, key: "ㄴ" })), true); // Hangul input
  assert.equal(isSaveShortcut(key({ ctrlKey: true, key: "Process" })), true);
  assert.equal(isSaveShortcut(key({ ctrlKey: true, code: "", key: "s" })), true);
  assert.equal(isSaveShortcut(key({ ctrlKey: true, code: "Semicolon", key: "s" })), true); // Dvorak: S is elsewhere
});

test("other keys and Shift / Alt combinations are left to the editor", () => {
  for (const e of [
    key({}), // s alone
    key({ ctrlKey: true, shiftKey: true }), // Ctrl+Shift+S: the editor's "Save as"
    key({ ctrlKey: true, altKey: true }),
    key({ metaKey: true, shiftKey: true }),
    key({ ctrlKey: true, code: "KeyD", key: "d" }),
    key({ ctrlKey: true, code: "KeyD", key: "ㅇ" }),
    key({ ctrlKey: true, code: "", key: undefined }),
    key({ ctrlKey: true, key: "o" }), // Dvorak: the key at the S position is O
    key({ ctrlKey: true, key: "R" }), // Colemak: R
  ]) {
    assert.equal(isSaveShortcut(e), false, JSON.stringify(e));
  }
});

// A parent page: its notice slot ".notifications.pull-right" and showServerAlert
const host = (showServerAlert, slot = {}) => ({
  showServerAlert,
  document: { querySelector: (selector) => (selector === ".notifications.pull-right" ? slot : null) },
});

test("the notice goes to the parent page's showServerAlert as it is", () => {
  const shown = [];
  const win = { parent: host((text) => shown.push(text)) };
  assert.equal(showParentAlert(win, "Saved to the server. 10:20:30"), true);
  assert.deepEqual(shown, ["Saved to the server. 10:20:30"]);
});

test("without a parent page that shows notices the caller has to show it itself", () => {
  const never = () => assert.fail("must not be called");
  // The editor opened on its own: window.parent is the window itself, even if it had the function
  const alone = host(never);
  alone.parent = alone;
  assert.equal(showParentAlert(alone, "x"), false);
  // A parent page without the function
  assert.equal(showParentAlert({ parent: host(undefined) }, "x"), false);
  assert.equal(showParentAlert({ parent: host("no") }, "x"), false);
  // A parent page with the function but no slot to draw into: it would show nothing
  assert.equal(showParentAlert({ parent: host(never, null) }, "x"), false);
  // A parent of another origin: reading its properties throws
  const crossOrigin = {
    get parent() {
      return new Proxy(
        {},
        {
          get() {
            throw new Error("Blocked a frame from accessing a cross-origin frame");
          },
        },
      );
    },
  };
  assert.equal(showParentAlert(crossOrigin, "x"), false);
  // The parent's function fails
  const broken = {
    parent: host(() => {
      throw new Error("boom");
    }),
  };
  assert.equal(showParentAlert(broken, "x"), false);
});

test("pending edits are sent with the editor's autosave call, on the editor itself", () => {
  const calls = [];
  const editor = {
    asc_Save(...args) {
      calls.push([this === editor, ...args]);
      return true;
    },
  };
  assert.equal(sendPendingEdits({ Asc: { editor } }), true);
  assert.deepEqual(calls, [[true, true]]); // asc_Save(true): an autosave, not the user's save
});

test("no editor, nothing sent or a failing editor: false, and nothing is thrown", () => {
  assert.equal(sendPendingEdits(null), false);
  assert.equal(sendPendingEdits(undefined), false);
  assert.equal(sendPendingEdits({}), false); // the frame has no editor (yet)
  assert.equal(sendPendingEdits({ Asc: {} }), false);
  assert.equal(sendPendingEdits({ Asc: { editor: {} } }), false);
  assert.equal(sendPendingEdits({ Asc: { editor: { asc_Save: "no" } } }), false);
  // Nothing pending, or the editor is busy: it answers false
  assert.equal(sendPendingEdits({ Asc: { editor: { asc_Save: () => false } } }), false);
  assert.equal(sendPendingEdits({ Asc: { editor: { asc_Save: () => undefined } } }), false);
  const broken = {
    Asc: {
      editor: {
        asc_Save() {
          throw new Error("boom");
        },
      },
    },
  };
  assert.equal(sendPendingEdits(broken), false);
  // A frame of another origin: reading its properties throws
  const crossOrigin = new Proxy(
    {},
    {
      get() {
        throw new Error("Blocked a frame from accessing a cross-origin frame");
      },
    },
  );
  assert.equal(sendPendingEdits(crossOrigin), false);
});
