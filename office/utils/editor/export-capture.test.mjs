// Run: node --test utils/editor/export-capture.test.mjs (Node 23+ strips the .ts types)
import { test } from "node:test";
import assert from "node:assert/strict";
import { ExportCaptureSlot } from "./export-capture.ts";

function capture(ext = "docx") {
  const calls = [];
  return {
    ext,
    calls,
    onData: (data) => calls.push(["data", data]),
    onError: (error) => calls.push(["error", String(error)]),
  };
}

test("the API export of the waited type is captured, once", () => {
  const slot = new ExportCaptureSlot();
  const c = capture("docx");
  slot.set(c);
  slot.bind({ title: "report.DOCX", isSaveAs: true });
  assert.equal(slot.take(), c);
  assert.equal(slot.take(), null);
  // The next export is a normal download again
  slot.bind({ title: "report.docx", isSaveAs: true });
  assert.equal(slot.take(), null);
  assert.deepEqual(c.calls, []);
});

test("exports from the editor's own menus and Save are never captured", () => {
  for (const cmd of [
    { title: "report.docx", isSaveAs: false }, // File > Download as
    { title: "report.docx" }, // Save (Ctrl+S)
    { title: "report.docx", isSaveAs: "true" },
    { title: "report.pdf", isSaveAs: true }, // another type
    { title: "docx", isSaveAs: true },
    { isSaveAs: true },
  ]) {
    const slot = new ExportCaptureSlot();
    const c = capture("docx");
    slot.set(c);
    slot.bind(cmd);
    assert.equal(slot.take(), null, JSON.stringify(cmd));
    // Still waiting for its own export
    slot.bind({ title: "report.docx", isSaveAs: true });
    assert.equal(slot.take(), c, JSON.stringify(cmd));
  }
});

test("cancel drops a waiting capture only", () => {
  const slot = new ExportCaptureSlot();
  assert.equal(slot.cancel(), false);

  const c = capture();
  slot.set(c);
  assert.equal(slot.cancel(capture()), false); // not this one
  assert.equal(slot.cancel(c), true);
  slot.bind({ title: "report.docx", isSaveAs: true });
  assert.equal(slot.take(), null);

  // Once its export has started it can no longer be cancelled
  slot.set(c);
  slot.bind({ title: "report.docx", isSaveAs: true });
  assert.equal(slot.cancel(), false);
  assert.equal(slot.cancel(c), false);
  assert.equal(slot.take(), c);
});

test("a captured export that never completes fails when the next export starts", () => {
  const slot = new ExportCaptureSlot();
  const c = capture();
  slot.set(c);
  slot.bind({ title: "report.docx", isSaveAs: true });
  // The next export starts before the first one completed
  slot.bind({ title: "report.docx", isSaveAs: true });
  assert.deepEqual(c.calls, [["error", "Error: Export restarted"]]);
  assert.equal(slot.take(), null);
});

test("a new capture replaces the one before it", () => {
  const slot = new ExportCaptureSlot();
  const first = capture();
  const second = capture();
  slot.set(first);
  slot.set(second);
  slot.bind({ title: "report.docx", isSaveAs: true });
  assert.equal(slot.take(), second);
  assert.deepEqual(first.calls, []);
});
