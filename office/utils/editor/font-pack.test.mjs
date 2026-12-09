// Run: node --test utils/editor/font-pack.test.mjs (Node 23+ strips the .ts types)
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  addFontPack,
  addFontPacks,
  appendSelectionRecords,
  appendSpriteTiles,
  createSpriteMiddleware,
  FONT_PACK_DIRS,
  loadFontPack,
  loadFontPacks,
  parseFontPack,
  spriteFileName,
} from "./font-pack.ts";

const u32le = (n) => String.fromCharCode(n & 255, (n >>> 8) & 255, (n >>> 16) & 255, (n >>> 24) & 255);
/** A selection record as the editor reads it: its own length first, then the fields (here: text). */
const record = (text) => btoa(u32le(4 + text.length) + text);
const bin = (texts) => btoa(u32le(texts.length) + texts.map((t) => atob(record(t))).join(""));
/** The records of a bin, walked by their length fields; throws when the bytes do not add up. */
const recordsOf = (b64) => {
  const s = atob(b64);
  const u32 = (at) => (s.charCodeAt(at) | (s.charCodeAt(at + 1) << 8) | (s.charCodeAt(at + 2) << 16) | (s.charCodeAt(at + 3) << 24)) >>> 0;
  const out = [];
  let at = 4;
  for (let i = 0; i < u32(0); i++) {
    const len = u32(at);
    out.push(s.slice(at + 4, at + len));
    at += len;
  }
  assert.equal(at, s.length, "records end where the bin ends");
  return out;
};

const packJson = () => ({
  pack: "freesentation",
  appRoot: "v9.3.0-138",
  fonts: [
    { file: "freesentation/Freesentation-4Regular", name: "Freesentation 4 Regular", names: ["프리젠테이션 4 Regular"], weight: 400, record: record("regular") },
    { file: "freesentation/Freesentation-9Black", name: "Freesentation 9 Black", names: ["프리젠테이션 9 Black"], weight: 900, record: record("black") },
  ],
});

/** A pack with a family that has a bold file of its own, and one that has not. */
const boldPackJson = () => ({
  pack: "pretendard",
  appRoot: "v9.3.0-138",
  fonts: [
    {
      file: "pretendard/Pretendard-Regular", name: "Pretendard", names: [], weight: 400, record: record("p regular"),
      bold: { file: "pretendard/Pretendard-Bold", record: record("p bold") },
    },
    { file: "pretendard/Pretendard-Black", name: "Pretendard Black", names: [], weight: 900, record: record("p black") },
  ],
});

/** Swap a global for the duration of fn (fetch, console.warn). */
const withGlobal = async (owner, key, value, fn) => {
  const before = owner[key];
  owner[key] = value;
  try {
    return await fn();
  } finally {
    owner[key] = before;
  }
};

test("parseFontPack keeps file, name, record and weight of each font", () => {
  assert.deepEqual(parseFontPack(packJson()), {
    fonts: [
      { file: "freesentation/Freesentation-4Regular", name: "Freesentation 4 Regular", record: record("regular"), weight: 400 },
      { file: "freesentation/Freesentation-9Black", name: "Freesentation 9 Black", record: record("black"), weight: 900 },
    ],
  });
});

test("parseFontPack: a font without a usable weight is kept, without one", () => {
  const data = packJson();
  delete data.fonts[0].weight;
  data.fonts[1].weight = "900";
  assert.deepEqual(parseFontPack(data), {
    fonts: [
      { file: "freesentation/Freesentation-4Regular", name: "Freesentation 4 Regular", record: record("regular") },
      { file: "freesentation/Freesentation-9Black", name: "Freesentation 9 Black", record: record("black") },
    ],
  });
});

test("parseFontPack keeps the bold file of a family", () => {
  assert.deepEqual(parseFontPack(boldPackJson()), {
    fonts: [
      {
        file: "pretendard/Pretendard-Regular", name: "Pretendard", record: record("p regular"), weight: 400,
        bold: { file: "pretendard/Pretendard-Bold", record: record("p bold") },
      },
      { file: "pretendard/Pretendard-Black", name: "Pretendard Black", record: record("p black"), weight: 900 },
    ],
  });
});

test("parseFontPack rejects a pack whose bold file is not one", () => {
  const one = (bold) => ({ fonts: [{ ...boldPackJson().fonts[0], bold }] });
  const good = boldPackJson().fonts[0].bold;
  for (const [what, bold] of [
    ["null", null],
    ["a file id", "pretendard/Pretendard-Bold"],
    ["no file", { record: good.record }],
    ["a file id that leaves the folder", { ...good, file: "pretendard/../../sdkjs/x" }],
    ["no record", { file: good.file }],
    ["a cut-off record", { ...good, record: btoa(u32le(11) + "p bol") }],
  ]) {
    assert.equal(parseFontPack(one(bold)), null, what);
  }
});

test("parseFontPack rejects what is not a pack", () => {
  const one = (font) => ({ fonts: [{ ...packJson().fonts[0], ...font }] });
  for (const [what, data] of [
    ["null", null],
    ["a string", "pack"],
    ["no fonts", { pack: "x" }],
    ["fonts not a list", { fonts: {} }],
    ["an empty list", { fonts: [] }],
    ["a null font", { fonts: [null] }],
    ["a file id that leaves the folder", one({ file: "freesentation/../../sdkjs/x" })],
    ["a root-relative file id", one({ file: "/freesentation/x" })],
    ["a file id without a folder", one({ file: "Freesentation-4Regular" })],
    ["a file id with a query", one({ file: "freesentation/x?y" })],
    ["no file", one({ file: undefined })],
    ["an empty name", one({ name: "" })],
    ["a name that is not text", one({ name: 4 })],
    ["a record that is not base64", one({ record: "***" })],
    ["a record that is not text", one({ record: 1 })],
    ["a record shorter than its length field", one({ record: btoa(u32le(4)).slice(0, 4) })],
    ["a cut-off record", one({ record: btoa(u32le(11) + "regul") })],
    ["a record with bytes after its end", one({ record: btoa(u32le(6) + "regular") })],
  ]) {
    assert.equal(parseFontPack(data), null, what);
  }
});

test("loadFontPack reads the pack from the given URL", async () => {
  const urls = [];
  const fetchOk = async (url) => {
    urls.push(url);
    return new Response(JSON.stringify(packJson()), { status: 200 });
  };
  const pack = await withGlobal(globalThis, "fetch", fetchOk, () => loadFontPack("/office/v9.3.0-138/fonts/freesentation/pack.json"));
  assert.equal(pack.fonts.length, 2);
  assert.deepEqual(urls, ["/office/v9.3.0-138/fonts/freesentation/pack.json"]);
});

test("loadFontPack: no pack on the server is not an error", async () => {
  const warnings = [];
  const pack = await withGlobal(console, "warn", (...a) => warnings.push(a), () =>
    withGlobal(globalThis, "fetch", async () => new Response("<html>404</html>", { status: 404 }), () => loadFontPack("/x/pack.json")),
  );
  assert.equal(pack, null);
  assert.equal(warnings.length, 0);
});

test("loadFontPack: broken content, a wrong shape and a network error give null and a warning", async () => {
  for (const [what, fetchStub] of [
    ["not JSON", async () => new Response("<html>ok</html>", { status: 200 })],
    ["JSON that is not a pack", async () => new Response('{"fonts":[]}', { status: 200 })],
    ["a network error", async () => { throw new TypeError("Failed to fetch"); }],
  ]) {
    const warnings = [];
    const pack = await withGlobal(console, "warn", (...a) => warnings.push(a), () =>
      withGlobal(globalThis, "fetch", fetchStub, () => loadFontPack("/x/pack.json")),
    );
    assert.equal(pack, null, what);
    assert.equal(warnings.length, 1, what);
  }
});

test("appendSelectionRecords adds the records after the old ones and raises the count", () => {
  const before = bin(["a", "bb"]);
  const after = appendSelectionRecords(before, [record("regular"), record("black")]);
  assert.deepEqual(recordsOf(after), ["a", "bb", "regular", "black"]);
  // the old records are byte for byte where they were
  assert.equal(atob(after).slice(4, atob(before).length), atob(before).slice(4));
});

test("appendSelectionRecords carries the count over a byte boundary", () => {
  const texts = Array.from({ length: 224 }, (_, i) => "r" + i);
  const nine = Array.from({ length: 9 }, (_, i) => record("n" + i));
  assert.equal(recordsOf(appendSelectionRecords(bin(texts), nine)).length, 233);
  const many = Array.from({ length: 255 }, () => "x");
  const one = appendSelectionRecords(bin(many), [record("y")]);
  assert.equal(recordsOf(one).length, 256);
  assert.deepEqual([...atob(one).slice(0, 4)].map((c) => c.charCodeAt(0)), [0, 1, 0, 0]);
});

const catalog = () => ({
  __fonts_files: ["000", "068", "001"],
  __fonts_infos: [
    ["Arial", 0, 0, 1, 0, -1, -1, -1, -1],
    ["Carlito", 2, 0, -1, -1, -1, -1, -1, -1],
  ],
  g_fonts_selection_bin: bin(["arial", "arial italic", "carlito"]),
});

test("addFontPack appends file ids, rows and records, and returns the first new row", () => {
  const win = catalog();
  const pack = parseFontPack(packJson());
  assert.equal(addFontPack(win, pack), 2);
  assert.deepEqual(win.__fonts_files, ["000", "068", "001", "freesentation/Freesentation-4Regular", "freesentation/Freesentation-9Black"]);
  assert.deepEqual(win.__fonts_infos, [
    ...catalog().__fonts_infos,
    // regular file = its place in __fonts_files, no italic / bold / bold italic file
    ["Freesentation 4 Regular", 3, 0, -1, -1, -1, -1, -1, -1],
    ["Freesentation 9 Black", 4, 0, -1, -1, -1, -1, -1, -1],
  ]);
  assert.deepEqual(recordsOf(win.g_fonts_selection_bin), ["arial", "arial italic", "carlito", "regular", "black"]);
});

test("addFontPack puts the record of the regular weight first, the rows stay in the pack's order", () => {
  // The editor takes the first of equally matching records: a name the fonts share ("Freesentation")
  // then gets the regular one, not the first of the list.
  const font = (text, weight) => ({ file: "freesentation/" + text, name: "Freesentation " + text, record: record(text), ...(weight ? { weight } : {}) });
  const win = catalog();
  addFontPack(win, { fonts: [font("thin", 250), font("light", 300), font("regular", 400), font("medium", 500), font("black", 900)] });
  assert.deepEqual(win.__fonts_files.slice(3), ["thin", "light", "regular", "medium", "black"].map((t) => "freesentation/" + t));
  assert.deepEqual(win.__fonts_infos.slice(2).map((row) => row[0]), ["thin", "light", "regular", "medium", "black"].map((t) => "Freesentation " + t));
  // regular, then by distance from it; equally far (light, medium) in the pack's order
  assert.deepEqual(recordsOf(win.g_fonts_selection_bin).slice(3), ["regular", "light", "medium", "thin", "black"]);
  // no weights in the pack: the pack's order
  const plain = catalog();
  addFontPack(plain, { fonts: [font("thin"), font("black"), font("regular")] });
  assert.deepEqual(recordsOf(plain.g_fonts_selection_bin).slice(3), ["thin", "black", "regular"]);
  // a font without a weight does not get ahead of the regular one, and the pack itself is not reordered
  const mixed = { fonts: [font("unknown"), font("black", 900), font("regular", 400)] };
  const some = catalog();
  addFontPack(some, mixed);
  assert.deepEqual(recordsOf(some.g_fonts_selection_bin).slice(3), ["regular", "black", "unknown"]);
  assert.deepEqual(mixed.fonts.map((f) => f.file), ["freesentation/unknown", "freesentation/black", "freesentation/regular"]);
});

test("addFontPack: a bold file takes the bold place of its family's row, its record follows the regular one", () => {
  const win = catalog();
  assert.equal(addFontPack(win, parseFontPack(boldPackJson())), 2);
  assert.deepEqual(win.__fonts_files.slice(3), ["pretendard/Pretendard-Regular", "pretendard/Pretendard-Bold", "pretendard/Pretendard-Black"]);
  assert.deepEqual(win.__fonts_infos.slice(2), [
    // [name, regular file, face, italic file, face, bold file, face, bold italic file, face]
    ["Pretendard", 3, 0, -1, -1, 4, 0, -1, -1],
    ["Pretendard Black", 5, 0, -1, -1, -1, -1, -1, -1],
  ]);
  assert.deepEqual(recordsOf(win.g_fonts_selection_bin).slice(3), ["p regular", "p bold", "p black"]);
});

test("addFontPack changes nothing when the catalog is not there or not readable", () => {
  const pack = parseFontPack(packJson());
  for (const [what, change] of [
    ["already read by the editor (globals removed)", (w) => { delete w.__fonts_files; delete w.__fonts_infos; }],
    ["no file list", (w) => { delete w.__fonts_files; }],
    ["a file list that is not a list", (w) => { w.__fonts_files = "000"; }],
    ["no rows", (w) => { delete w.__fonts_infos; }],
    ["no selection bin", (w) => { delete w.g_fonts_selection_bin; }],
    ["an empty selection bin", (w) => { w.g_fonts_selection_bin = ""; }],
    ["a selection bin that is not base64", (w) => { w.g_fonts_selection_bin = "***"; }],
  ]) {
    const win = catalog();
    change(win);
    const before = JSON.stringify(win);
    assert.equal(addFontPack(win, pack), null, what);
    assert.equal(JSON.stringify(win), before, what);
  }
});

test("FONT_PACK_DIRS: packs that are on the server keep their place, new ones go to the end", () => {
  // The order is the order of the font list: a pack put before another moves that pack's rows.
  assert.deepEqual(FONT_PACK_DIRS, ["/fonts/freesentation", "/fonts/pretendard"]);
});

test("loadFontPacks reads the pack.json of every folder and leaves out the packs that are not there", async () => {
  const root = "/office/v9.3.0-138";
  const seen = [];
  const answer = (files) => async (url) => {
    seen.push(url);
    return files[url] ? new Response(JSON.stringify(files[url]), { status: 200 }) : new Response("404", { status: 404 });
  };
  const both = { [root + "/fonts/a/pack.json"]: packJson(), [root + "/fonts/b/pack.json"]: boldPackJson() };
  const packs = await withGlobal(globalThis, "fetch", answer(both), () => loadFontPacks(root, ["/fonts/a", "/fonts/b"]));
  assert.deepEqual(packs.map((p) => [p.dir, p.fonts.map((f) => f.name)]), [
    ["/fonts/a", ["Freesentation 4 Regular", "Freesentation 9 Black"]],
    ["/fonts/b", ["Pretendard", "Pretendard Black"]],
  ]);
  assert.deepEqual(seen.sort(), Object.keys(both).sort());
  // only the second pack is on the server (the first not uploaded): it is read all the same
  const second = await withGlobal(globalThis, "fetch", answer({ [root + "/fonts/b/pack.json"]: boldPackJson() }), () => loadFontPacks(root, ["/fonts/a", "/fonts/b"]));
  assert.deepEqual(second.map((p) => p.dir), ["/fonts/b"]);
  // none
  assert.deepEqual(await withGlobal(globalThis, "fetch", answer({}), () => loadFontPacks(root, ["/fonts/a", "/fonts/b"])), []);
  // by default: the folders of FONT_PACK_DIRS
  seen.length = 0;
  await withGlobal(globalThis, "fetch", answer({}), () => loadFontPacks(root));
  assert.deepEqual(seen, FONT_PACK_DIRS.map((dir) => root + dir + "/pack.json"));
});

test("addFontPacks appends the packs in order and tells where each pack's name tiles go", () => {
  const win = catalog();
  const packs = [
    { dir: "/fonts/a", ...parseFontPack(packJson()) },
    { dir: "/fonts/b", ...parseFontPack(boldPackJson()) },
  ];
  assert.deepEqual(addFontPacks(win, packs), [
    { dir: "/fonts/a", firstRow: 2, count: 2 },
    { dir: "/fonts/b", firstRow: 4, count: 2 },
  ]);
  assert.deepEqual(win.__fonts_infos.map((row) => row[0]), ["Arial", "Carlito", "Freesentation 4 Regular", "Freesentation 9 Black", "Pretendard", "Pretendard Black"]);
  // the first pack's part is what that pack alone gives
  const alone = catalog();
  addFontPack(alone, packs[0]);
  assert.deepEqual(win.__fonts_files.slice(0, alone.__fonts_files.length), alone.__fonts_files);
  assert.deepEqual(win.__fonts_infos.slice(0, alone.__fonts_infos.length), alone.__fonts_infos);
  assert.deepEqual(recordsOf(win.g_fonts_selection_bin), [...recordsOf(alone.g_fonts_selection_bin), "p regular", "p bold", "p black"]);
});

test("addFontPacks: nothing added when the catalog is not there, or there are no packs", () => {
  const gone = catalog();
  delete gone.__fonts_files;
  delete gone.__fonts_infos;
  const before = JSON.stringify(gone);
  assert.deepEqual(addFontPacks(gone, [{ dir: "/fonts/a", ...parseFontPack(packJson()) }]), []);
  assert.equal(JSON.stringify(gone), before);
  const win = catalog();
  assert.deepEqual(addFontPacks(win, []), []);
  assert.equal(JSON.stringify(win), JSON.stringify(catalog()));
});

const SPRITES = ["", "@1.25x", "@1.5x", "@1.75x", "@2x"].flatMap((scale) => ["", "_ea"].map((ea) => `fonts_thumbnail${ea}${scale}.png.bin`));

test("spriteFileName knows the ten font list sprites by the end of the path", () => {
  assert.equal(SPRITES.length, 10);
  for (const name of SPRITES) {
    // as the request proxy resolves "../../../../sdkjs/..." against the host page, and the real URL
    assert.equal(spriteFileName("http://h/sdkjs/common/Images/" + name), name);
    assert.equal(spriteFileName("http://h/office/v9.3.0-138/sdkjs/common/Images/" + name + "?v=1"), name);
  }
});

test("spriteFileName leaves other requests alone", () => {
  for (const url of [
    "http://h/office/v9.3.0-138/sdkjs/common/Images/fonts_thumbnail.png",
    "http://h/office/v9.3.0-138/sdkjs/common/Images/fonts_thumbnail@3x.png.bin",
    "http://h/office/v9.3.0-138/sdkjs/common/Images/fonts_thumbnail_ea@2x.png.bin.map",
    "http://h/office/v9.3.0-138/sdkjs/common/Images/cursors/text.png.bin",
    "http://h/office/v9.3.0-138/fonts/freesentation/fonts_thumbnail.png.bin",
    "http://h/office/v9.3.0-138/fonts/022",
    "not a url",
  ]) {
    assert.equal(spriteFileName(url), null, url);
  }
});

/** A sprite: header + the alpha of every pixel in the sprite's run-length encoding. */
const sprite = (width, height, alpha) => {
  const body = [];
  for (let i = 0; i < alpha.length; ) {
    if (alpha[i]) {
      body.push(alpha[i++]);
      continue;
    }
    let j = i;
    while (j < alpha.length && j - i < 255 && alpha[j] === 0) j++;
    body.push(0, j - i);
    i = j;
  }
  const out = new Uint8Array(12 + body.length);
  const view = new DataView(out.buffer);
  view.setInt32(0, width);
  view.setInt32(4, height);
  view.setInt32(8, alpha.length / (width * height));
  out.set(body, 12);
  return out;
};
/** What the font list's loader makes of a sprite (web-apps ComboBoxFonts CThumbnailLoader). */
const decode = (data) => {
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  const [width, height, count] = [view.getInt32(0), view.getInt32(4), view.getInt32(8)];
  const alpha = [];
  for (let p = 12; p < data.length; ) {
    const v = data[p++];
    if (v !== 0) {
      alpha.push(v);
      continue;
    }
    const run = data[p++];
    assert.ok(run >= 1 && run <= 255, "a run of transparent pixels is 1 to 255 long");
    for (let k = 0; k < run; k++) alpha.push(0);
  }
  return { width, height, count, alpha };
};
const tile = (width, height, value) => Array.from({ length: width * height }, (_, i) => (i % 3 === 0 ? value : 0));

test("appendSpriteTiles puts the pack's tiles after the sprite's own", () => {
  const own = [...tile(4, 2, 10), ...tile(4, 2, 20), ...tile(4, 2, 30)];
  const extra = [...tile(4, 2, 40), ...tile(4, 2, 50)];
  const merged = appendSpriteTiles(sprite(4, 2, own), 3, 2, sprite(4, 2, extra));
  assert.deepEqual(decode(merged), { width: 4, height: 2, count: 5, alpha: [...own, ...extra] });
});

test("appendSpriteTiles gives blank tiles when the pack's tiles are missing or do not fit", async () => {
  const own = [...tile(4, 2, 10), ...tile(4, 2, 20), ...tile(4, 2, 30)];
  const blank = (tiles) => Array.from({ length: 8 * tiles }, () => 0);
  for (const [what, tiles] of [
    ["no tiles", null],
    ["tiles of another width", sprite(8, 2, [...tile(8, 2, 40), ...tile(8, 2, 50)])],
    ["tiles of another height", sprite(4, 4, [...tile(4, 4, 40), ...tile(4, 4, 50)])],
    ["fewer tiles than rows", sprite(4, 2, tile(4, 2, 40))],
    ["more tiles than rows", sprite(4, 2, [...tile(4, 2, 40), ...tile(4, 2, 50), ...tile(4, 2, 60)])],
    ["bytes that are not a sprite", new Uint8Array([1, 2, 3])],
  ]) {
    const warnings = [];
    const merged = await withGlobal(console, "warn", (...a) => warnings.push(a), () => appendSpriteTiles(sprite(4, 2, own), 3, 2, tiles));
    assert.deepEqual(decode(merged), { width: 4, height: 2, count: 5, alpha: [...own, ...blank(2)] }, what);
    // tiles that are there but unusable are worth a line in the console, missing ones are not
    assert.equal(warnings.length, tiles ? 1 : 0, what);
  }
});

test("appendSpriteTiles: blank tiles when the number of pixels is and is not a multiple of 255", () => {
  for (const [width, height, count] of [[255, 2, 3], [300, 28, 9], [1, 1, 1]]) {
    const merged = appendSpriteTiles(sprite(width, height, tile(width, height, 9)), 1, count, null);
    const { alpha, count: n } = decode(merged);
    assert.equal(n, 1 + count);
    assert.equal(alpha.length, width * height * (1 + count));
    assert.ok(alpha.slice(width * height).every((v) => v === 0));
  }
});

test("appendSpriteTiles: a sprite whose tile count is not the first new row", async () => {
  const good = sprite(4, 2, [...tile(4, 2, 40), ...tile(4, 2, 50)]);
  const own = Array.from({ length: 8 * 6 }, () => 7);
  const warnings = [];
  await withGlobal(console, "warn", (...a) => warnings.push(a), () => {
    // fewer tiles than rows before the pack: every missing tile is blank, the pack's are not used
    const short = appendSpriteTiles(sprite(4, 2, tile(4, 2, 10)), 3, 2, good);
    assert.deepEqual(decode(short), { width: 4, height: 2, count: 5, alpha: [...tile(4, 2, 10), ...Array.from({ length: 32 }, () => 0)] });
    // already more tiles than the rows need: unchanged
    assert.deepEqual(decode(appendSpriteTiles(sprite(4, 2, own), 3, 2, good)), { width: 4, height: 2, count: 6, alpha: own });
  });
  assert.equal(warnings.length, 2);
});

test("appendSpriteTiles returns bytes that are not a sprite as they are", () => {
  assert.deepEqual([...appendSpriteTiles(new Uint8Array([1, 2, 3]), 3, 2, null)], [1, 2, 3]);
  const zeroWidth = sprite(4, 2, tile(4, 2, 1));
  new DataView(zeroWidth.buffer).setInt32(0, 0);
  assert.deepEqual([...appendSpriteTiles(zeroWidth, 1, 2, null)], [...zeroWidth]);
});

const request = (path) => new Request("http://h" + path);
/** The folder of the pack in the tests of the sprite middleware. */
const PACK = "/fonts/freesentation";
/** fetch stub answering by URL; a missing entry is a 404, a thrown one a network error. */
const fetchFrom = (files, seen) => async (url) => {
  seen.push(url);
  if (files[url] instanceof Error) throw files[url];
  return files[url] ? new Response(files[url], { status: 200 }) : new Response("404", { status: 404 });
};

test("the sprite middleware answers the font list sprite with the pack's tiles appended", async () => {
  const own = [...tile(4, 2, 10), ...tile(4, 2, 20), ...tile(4, 2, 30)];
  const extra = [...tile(4, 2, 40), ...tile(4, 2, 50)];
  const root = "/office/v9.3.0-138";
  const name = "fonts_thumbnail_ea@1.5x.png.bin";
  const seen = [];
  const files = {
    [root + "/sdkjs/common/Images/" + name]: sprite(4, 2, own),
    [root + PACK + "/" + name]: sprite(4, 2, extra),
  };
  const res = await withGlobal(globalThis, "fetch", fetchFrom(files, seen), () =>
    createSpriteMiddleware(root, [{ dir: PACK, firstRow: 3, count: 2 }])(request("/sdkjs/common/Images/" + name)),
  );
  assert.equal(res.status, 200);
  assert.deepEqual(decode(new Uint8Array(await res.arrayBuffer())), { width: 4, height: 2, count: 5, alpha: [...own, ...extra] });
  assert.deepEqual(seen.sort(), Object.keys(files).sort());
});

test("the sprite middleware appends the tiles of every pack, in the order of their rows", async () => {
  const own = [...tile(4, 2, 10), ...tile(4, 2, 20), ...tile(4, 2, 30)];
  const first = [...tile(4, 2, 40), ...tile(4, 2, 50)];
  const second = tile(4, 2, 60);
  const root = "/office/v9.3.0-138";
  const name = "fonts_thumbnail@2x.png.bin";
  const packs = [{ dir: "/fonts/a", firstRow: 3, count: 2 }, { dir: "/fonts/b", firstRow: 5, count: 1 }];
  const get = (files, seen = []) => withGlobal(globalThis, "fetch", fetchFrom(files, seen), async () =>
    decode(new Uint8Array(await (await createSpriteMiddleware(root, packs)(request("/sdkjs/common/Images/" + name))).arrayBuffer())),
  );
  const files = {
    [root + "/sdkjs/common/Images/" + name]: sprite(4, 2, own),
    [root + "/fonts/a/" + name]: sprite(4, 2, first),
    [root + "/fonts/b/" + name]: sprite(4, 2, second),
  };
  const seen = [];
  assert.deepEqual(await get(files, seen), { width: 4, height: 2, count: 6, alpha: [...own, ...first, ...second] });
  assert.deepEqual(seen.sort(), Object.keys(files).sort());
  // a pack without tiles gets blank ones: the tiles of the pack after it stay on their rows
  const blank = Array.from({ length: 16 }, () => 0);
  assert.deepEqual(await get({ ...files, [root + "/fonts/a/" + name]: undefined }), { width: 4, height: 2, count: 6, alpha: [...own, ...blank, ...second] });
  assert.deepEqual(await get({ ...files, [root + "/fonts/b/" + name]: new TypeError("Failed to fetch") }), { width: 4, height: 2, count: 6, alpha: [...own, ...first, ...blank.slice(8)] });
});

test("the sprite middleware: no tiles in the pack give blank tiles", async () => {
  const own = tile(4, 2, 10);
  const root = "/office/v9.3.0-138";
  const name = "fonts_thumbnail.png.bin";
  for (const [what, packFile] of [["not there", undefined], ["a network error", new TypeError("Failed to fetch")]]) {
    const files = { [root + "/sdkjs/common/Images/" + name]: sprite(4, 2, own), [root + PACK + "/" + name]: packFile };
    const res = await withGlobal(globalThis, "fetch", fetchFrom(files, []), () =>
      createSpriteMiddleware(root, [{ dir: PACK, firstRow: 1, count: 2 }])(request("/sdkjs/common/Images/" + name)),
    );
    assert.deepEqual(decode(new Uint8Array(await res.arrayBuffer())), { width: 4, height: 2, count: 3, alpha: [...own, ...Array.from({ length: 16 }, () => 0)] }, what);
  }
});

test("the sprite middleware leaves the request to the editor when it cannot help", async () => {
  const root = "/office/v9.3.0-138";
  const name = "fonts_thumbnail.png.bin";
  // another request: not looked at, nothing fetched
  const seen = [];
  assert.equal(await withGlobal(globalThis, "fetch", fetchFrom({}, seen), () => createSpriteMiddleware(root, [{ dir: PACK, firstRow: 1, count: 2 }])(request("/office/v9.3.0-138/fonts/022"))), null);
  assert.deepEqual(seen, []);
  // the sprite itself is not there, or the network fails
  for (const own of [undefined, new TypeError("Failed to fetch")]) {
    const files = { [root + "/sdkjs/common/Images/" + name]: own, [root + PACK + "/" + name]: sprite(4, 2, tile(4, 2, 1)) };
    const res = await withGlobal(globalThis, "fetch", fetchFrom(files, []), () =>
      createSpriteMiddleware(root, [{ dir: PACK, firstRow: 1, count: 1 }])(request("/sdkjs/common/Images/" + name)),
    );
    assert.equal(res, null);
  }
});
