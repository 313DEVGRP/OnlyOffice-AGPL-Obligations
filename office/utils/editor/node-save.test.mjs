// Run: node --test utils/editor/node-save.test.mjs (Node 23+ strips the .ts types)
import { test } from "node:test";
import assert from "node:assert/strict";
import { decodeLoadUri } from "./loaduri.ts";
import { nodeSaveTarget, putNodeFile, saveTargetFor } from "./node-save.ts";

test("a workspace node opened by ?loaduri= is saved back to the same node", () => {
  assert.deepEqual(
    nodeSaveTarget("/auth-user/hub/workspaces/4f2a9c1e-77aa-4b0e-9d2f-0c1d2e3f4a5b/node/42.docx"),
    { url: "/auth-user/hub/workspaces/4f2a9c1e-77aa-4b0e-9d2f-0c1d2e3f4a5b/node/42", ext: "docx" },
  );
  assert.deepEqual(nodeSaveTarget("/auth-user/hub/workspaces/ws/node/7.xlsx"), {
    url: "/auth-user/hub/workspaces/ws/node/7",
    ext: "xlsx",
  });
  assert.deepEqual(nodeSaveTarget("/auth-user/hub/workspaces/ws/node/7.PPTX"), {
    url: "/auth-user/hub/workspaces/ws/node/7",
    ext: "pptx",
  });
  // A PDF node too: saved as it was opened (the editor shows PDFs read-only)
  assert.deepEqual(nodeSaveTarget("/auth-user/hub/workspaces/ws/node/42.pdf"), {
    url: "/auth-user/hub/workspaces/ws/node/42",
    ext: "pdf",
  });
  assert.deepEqual(nodeSaveTarget(decodeLoadUri("auth-user_hub_workspaces_ab-12_node_7-pdf")), {
    url: "/auth-user/hub/workspaces/ab-12/node/7",
    ext: "pdf",
  });
  // The value the wiki tree builds (wikiof/js/landing/wiki-tree.js)
  assert.deepEqual(nodeSaveTarget(decodeLoadUri("auth-user_hub_workspaces_ab-12_node_7-xlsx")), {
    url: "/auth-user/hub/workspaces/ab-12/node/7",
    ext: "xlsx",
  });
});

test("anything else has no server node to save to", () => {
  for (const path of [
    null,
    "",
    "/auth-anon/hub/workspaces/wikiof/node/42.docx",
    "/auth-anon/hub/workspaces/wikiof/node/42.pdf",
    "/auth-user/hub/workspaces/ws/node/42.doc",
    "/auth-user/hub/workspaces/ws/node/42.xls",
    "/auth-user/hub/workspaces/ws/node/42.ppt",
    "/auth-user/hub/workspaces/ws/node/42.constructor",
    "/auth-user/hub/workspaces/ws/node/4a.docx",
    "/auth-user/hub/workspaces/ws/node/42",
    "/auth-user/hub/workspaces/ws/node/1234567890123456789.docx",
    "/auth-user/hub/workspaces/ws/node/42/versions.docx",
    "/auth-user/hub/workspaces/a/b/node/42.docx",
    "/auth-user/hub/workspaces//node/42.docx",
    "/auth-user/api/hub/file/intro.docx",
    "/x/auth-user/hub/workspaces/ws/node/42.docx",
    "/auth-user/hub/workspaces/ws/node/42.docx?x=1",
  ]) {
    assert.equal(nodeSaveTarget(path), null, JSON.stringify(path));
  }
});

test("an imported file is saved to the page's node only when it has the node's kind", () => {
  const docx = { url: "/auth-user/hub/workspaces/ws/node/42", ext: "docx" };
  const xlsx = { url: "/auth-user/hub/workspaces/ws/node/7", ext: "xlsx" };
  const pptx = { url: "/auth-user/hub/workspaces/ws/node/9", ext: "pptx" };
  const pdf = { url: "/auth-user/hub/workspaces/ws/node/11", ext: "pdf" };
  // The file name plays no part: a .doc or .docx of any name is "word"
  assert.equal(saveTargetFor(docx, "word"), docx);
  assert.equal(saveTargetFor(xlsx, "cell"), xlsx);
  assert.equal(saveTargetFor(pptx, "slide"), pptx);
  // A PDF imported on a PDF node page becomes a new version of that node
  assert.equal(saveTargetFor(pdf, "pdf"), pdf);
  for (const [node, type] of [
    [docx, "cell"],
    [docx, "slide"],
    [docx, "pdf"],
    [docx, "draw"],
    [xlsx, "word"],
    [xlsx, "pdf"],
    [pptx, "cell"],
    [pptx, "pdf"],
    [pdf, "word"],
    [pdf, "cell"],
    [pdf, "slide"],
    [null, "word"], // the page was not opened from a node
    [null, "pdf"],
  ]) {
    assert.equal(saveTargetFor(node, type), null, JSON.stringify([node, type]));
  }
  // Opened from a node, then imported: same target as the node itself
  assert.deepEqual(
    saveTargetFor(nodeSaveTarget("/auth-user/hub/workspaces/ws/node/42.docx"), "word"),
    docx,
  );
});

const target = { url: "/auth-user/hub/workspaces/ws/node/42", ext: "docx" };
const bytes = new Uint8Array([80, 75, 3, 4, 20]);

/** Replace global fetch for one call; returns what it was called with. */
async function withFetch(impl, run) {
  const calls = [];
  const original = globalThis.fetch;
  globalThis.fetch = async (url, init) => {
    calls.push({ url, init });
    return impl();
  };
  try {
    return { result: await run(), calls };
  } finally {
    globalThis.fetch = original;
  }
}

test("PUT sends the file bytes, X-File-Ext and the session cookie to the gateway path", async () => {
  const { result, calls } = await withFetch(
    () => ({ ok: true, status: 201, type: "basic" }),
    () => putNodeFile(target, bytes),
  );
  assert.equal(result, "saved");
  assert.equal(calls.length, 1);
  const { url, init } = calls[0];
  assert.equal(url, "/auth-user/hub/workspaces/ws/node/42");
  assert.equal(init.method, "PUT");
  assert.equal(init.credentials, "same-origin");
  assert.equal(init.redirect, "manual");
  assert.deepEqual(init.headers, {
    "X-File-Ext": "docx",
    "Content-Type": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  });
  // A Blob body makes the browser send Content-Length (Broker-Hub answers 411 without it)
  assert.ok(init.body instanceof Blob);
  assert.deepEqual(new Uint8Array(await init.body.arrayBuffer()), bytes);
});

test("a PDF is PUT with X-File-Ext pdf and Content-Type application/pdf", async () => {
  const pdfBytes = new Uint8Array([37, 80, 68, 70, 45]); // "%PDF-"
  const { result, calls } = await withFetch(
    () => ({ ok: true, status: 200, type: "basic" }),
    () => putNodeFile({ url: "/auth-user/hub/workspaces/ws/node/11", ext: "pdf" }, pdfBytes),
  );
  assert.equal(result, "saved");
  assert.equal(calls[0].url, "/auth-user/hub/workspaces/ws/node/11");
  assert.deepEqual(calls[0].init.headers, { "X-File-Ext": "pdf", "Content-Type": "application/pdf" });
  assert.deepEqual(new Uint8Array(await calls[0].init.body.arrayBuffer()), pdfBytes);
});

test("PUT result: 2xx saved, 401 or a login redirect login, the rest failed", async () => {
  const cases = [
    [{ ok: true, status: 200, type: "basic" }, "saved"],
    [{ ok: true, status: 201, type: "basic" }, "saved"],
    [{ ok: false, status: 401, type: "basic" }, "login"],
    [{ ok: false, status: 0, type: "opaqueredirect" }, "login"],
    [{ ok: false, status: 400, type: "basic" }, "failed"],
    [{ ok: false, status: 403, type: "basic" }, "failed"],
    [{ ok: false, status: 411, type: "basic" }, "failed"],
    [{ ok: false, status: 500, type: "basic" }, "failed"],
  ];
  for (const [response, expected] of cases) {
    const { result } = await withFetch(() => response, () => putNodeFile(target, bytes));
    assert.equal(result, expected, JSON.stringify(response));
  }
});

test("PUT never throws: a network error is failed", async () => {
  const { result } = await withFetch(
    () => {
      throw new TypeError("Failed to fetch");
    },
    () => putNodeFile(target, bytes),
  );
  assert.equal(result, "failed");
});
