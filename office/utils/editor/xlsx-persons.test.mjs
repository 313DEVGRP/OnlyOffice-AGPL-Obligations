// Run: node --test utils/editor/xlsx-persons.test.mjs (Node 23+ strips the .ts types; needs node_modules for fflate)
import { test } from "node:test";
import assert from "node:assert/strict";
import { zipSync, unzipSync, strToU8, strFromU8 } from "fflate";
import { fixXlsxPersonIds } from "./xlsx-persons.ts";

// The parts as x2t (cryptpad v9.3.0) writes them: the person id in upper case, personId in lower case
const PERSON =
  '<personList xmlns="http://schemas.microsoft.com/office/spreadsheetml/2018/threadedcomments">' +
  '<person displayName="e2e-user" id="{B390609B-3B7B-C437-38D9-0528B86A05D7}" userId="6f1c2b8e" providerId="Teamlab"/></personList>';
const THREADED =
  '<ThreadedComments><threadedComment ref="A1" dT="2026-12-09T08:14:00.00" ' +
  'personId="{b390609b-3b7b-c437-38d9-0528b86a05d7}" id="{B9BE2EC5-DFAC-DD39-ED41-1FE4D40C2CC8}"><text>hi</text></threadedComment></ThreadedComments>';

function xlsx(parts) {
  return zipSync(Object.fromEntries(Object.entries(parts).map(([name, text]) => [name, strToU8(text)])));
}

test("person ids are lower-cased so that the threaded comments' personId finds its person", () => {
  const out = unzipSync(fixXlsxPersonIds(xlsx({
    "[Content_Types].xml": "<Types/>",
    "xl/persons/person.xml": PERSON,
    "xl/threadedComments/threadedComment1.xml": THREADED,
  })));
  assert.match(strFromU8(out["xl/persons/person.xml"]), / id="\{b390609b-3b7b-c437-38d9-0528b86a05d7\}"/);
  // Everything else as it was: the name, the other attributes, the other parts and their order
  assert.equal(
    strFromU8(out["xl/persons/person.xml"]),
    PERSON.replace("{B390609B-3B7B-C437-38D9-0528B86A05D7}", "{b390609b-3b7b-c437-38d9-0528b86a05d7}"),
  );
  assert.equal(strFromU8(out["xl/threadedComments/threadedComment1.xml"]), THREADED);
  assert.deepEqual(Object.keys(out), ["[Content_Types].xml", "xl/persons/person.xml", "xl/threadedComments/threadedComment1.xml"]);
});

test("nothing to change (no persons, ids already lower case, not a zip): the input itself", () => {
  const noPersons = xlsx({ "[Content_Types].xml": "<Types/>", "xl/workbook.xml": "<workbook/>" });
  assert.equal(fixXlsxPersonIds(noPersons), noPersons);
  const lower = xlsx({ "xl/persons/person.xml": PERSON.replace("{B390609B-3B7B-C437-38D9-0528B86A05D7}", "{b390609b-3b7b-c437-38d9-0528b86a05d7}") });
  assert.equal(fixXlsxPersonIds(lower), lower);
  const notZip = new Uint8Array([1, 2, 3, 4]);
  assert.equal(fixXlsxPersonIds(notZip), notZip);
});
