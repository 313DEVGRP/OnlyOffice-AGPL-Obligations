// Run: node --test utils/editor/me.test.mjs (Node 23+ strips the .ts types)
import { test } from "node:test";
import assert from "node:assert/strict";
import { editorUserFromClaims } from "./me.ts";

test("the editor user is the Keycloak account: preferred_username as the name, sub as the id", () => {
  assert.deepEqual(
    editorUserFromClaims({
      sub: "6f1c2b8e-0000-4000-8000-000000000e2e",
      preferred_username: "e2e-user",
      name: "테스트 사용자",
      email: "e2e@example.com",
    }),
    { id: "6f1c2b8e-0000-4000-8000-000000000e2e", name: "e2e-user" },
  );
});

test("without a sub the name is also the id; spaces around the name are dropped", () => {
  assert.deepEqual(editorUserFromClaims({ preferred_username: "  kim  " }), { id: "kim", name: "kim" });
  assert.deepEqual(editorUserFromClaims({ preferred_username: "kim", sub: "" }), { id: "kim", name: "kim" });
});

test("no usable preferred_username: null (the editor keeps its default user)", () => {
  for (const claims of [
    null,
    undefined,
    "e2e-user",
    42,
    {},
    { name: "테스트 사용자", sub: "x" },
    { preferred_username: "" },
    { preferred_username: "   " },
    { preferred_username: 7 },
    { preferred_username: null },
  ]) {
    assert.equal(editorUserFromClaims(claims), null, JSON.stringify(claims));
  }
});
