// Run: node --test utils/editor/loaduri.test.mjs (Node 23+ strips the .ts types)
import { test } from "node:test";
import assert from "node:assert/strict";
import { decodeLoadUri } from "./loaduri.ts";

test("decodes ?loaduri= to a root-relative path", () => {
  assert.equal(
    decodeLoadUri("auth-anon_api_hub_file_intro-pptx"),
    "/auth-anon/api/hub/file/intro.pptx",
  );
  assert.equal(
    decodeLoadUri("auth-user_api_hub_s3_wbs-xlsx"),
    "/auth-user/api/hub/s3/wbs.xlsx",
  );
  assert.equal(decodeLoadUri("a_my-file-docx"), "/a/my-file.docx");
  assert.equal(decodeLoadUri("a_b-PDF"), "/a/b.PDF");
  assert.equal(decodeLoadUri("intro-xlsx"), "/intro.xlsx");
});

test("rejects values that are not a same-origin office file path", () => {
  for (const value of [
    null,
    "",
    "intro",
    "a_intro-exe",
    "a__b-pptx",
    "_a-pptx",
    "a_-pptx",
    "a_b-pptx_",
    "a/b-pptx",
    "..%2F-pptx",
    "https:_evil.com_x-pptx",
    "_evil-com_x-pptx",
    "a.b-pptx",
    "a_b-",
    " a-pptx",
    "a-b_c",
    "a_b-pptx\n",
  ]) {
    assert.equal(decodeLoadUri(value), null, JSON.stringify(value));
  }
});
