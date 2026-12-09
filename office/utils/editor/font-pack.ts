/**
 * Font packs: fonts the editor's own catalog (<APP_ROOT>/sdkjs/common/AllFonts.js) does not have.
 * A pack is a folder on the asset server — font files, name tiles for the font list and pack.json,
 * the list of its fonts — made by scripts/font-pack. Until a folder is uploaded it adds nothing:
 * with no pack on the server the editor works as before.
 *
 * The editor (sdkjs 9.3.0-138) reads its catalog once, when sdk-all.js runs, from globals that
 * AllFonts.js has set in the editor frame: __fonts_files (font file ids), __fonts_infos (one row
 * per font family) and g_fonts_selection_bin (what it picks a font by: names, weight, ranges).
 * The packs' fonts are appended to those three before that. The engine then fetches a font file
 * (<APP_ROOT>/fonts/<file id>) only when a document uses the font.
 */

/**
 * The pack folders under APP_ROOT, in the order their fonts follow the editor's own in the font list.
 * Immutable like every asset: a changed pack goes to a new folder. A new pack goes to the end of
 * this list, so the rows of the packs before it stay where they are.
 */
export const FONT_PACK_DIRS = ["/fonts/freesentation", "/fonts/pretendard"];
const FONT_PACK_MANIFEST = "/pack.json";

/** One font file of a pack. */
export interface PackFace {
  /** Font file id: the engine requests <APP_ROOT>/fonts/<file> */
  file: string;
  /** base64 of the file's selection record, in the format of g_fonts_selection_bin */
  record: string;
}

/** One font family of pack.json: a row of the font list. Its other field (names) is for people. */
export interface PackFont extends PackFace {
  /** Font family name, as the catalog row and the record have it */
  name: string;
  /** Weight class (400 = regular): decides which font a name shared by several of them gets */
  weight?: number;
  /** The family's own bold file ("Pretendard": Pretendard-Bold). Without one the engine thickens the regular file. */
  bold?: PackFace;
}

export interface FontPack {
  fonts: PackFont[];
}

/** A pack that was read, with its folder under APP_ROOT. */
export interface LoadedFontPack extends FontPack {
  dir: string;
}

/** Where a pack's name tiles go in the font list sprite: the pack's folder, its first row, its rows. */
export interface PackTiles {
  dir: string;
  firstRow: number;
  count: number;
}

/** "<pack folder>/<file>": stays inside <APP_ROOT>/fonts/ */
const FILE_ID = /^[A-Za-z0-9-]+\/[A-Za-z0-9-]+$/;

function readUint32LE(bytes: string, at: number): number {
  return (
    (bytes.charCodeAt(at) |
      (bytes.charCodeAt(at + 1) << 8) |
      (bytes.charCodeAt(at + 2) << 16) |
      (bytes.charCodeAt(at + 3) << 24)) >>>
    0
  );
}

function uint32LE(value: number): string {
  return String.fromCharCode(
    value & 255,
    (value >>> 8) & 255,
    (value >>> 16) & 255,
    (value >>> 24) & 255,
  );
}

/**
 * The file id and record of a font file, or null when they are not. A record starts with its own
 * length (uint32, little-endian), so a cut-off record is caught here and never reaches the editor.
 */
function parseFace(data: unknown): PackFace | null {
  const { file, record } = (data ?? {}) as Record<string, unknown>;
  if (typeof file !== "string" || !FILE_ID.test(file)) return null;
  if (typeof record !== "string") return null;
  let bytes: string;
  try {
    bytes = atob(record);
  } catch {
    return null;
  }
  if (bytes.length < 4 || readUint32LE(bytes, 0) !== bytes.length) return null;
  return { file, record };
}

/** The fonts of a pack.json, or null when it is not one. */
export function parseFontPack(data: unknown): FontPack | null {
  const list = (data as { fonts?: unknown } | null)?.fonts;
  if (!Array.isArray(list) || list.length === 0) return null;
  const fonts: PackFont[] = [];
  for (const item of list) {
    const face = parseFace(item);
    const { name, weight, bold } = (item ?? {}) as Record<string, unknown>;
    if (!face || typeof name !== "string" || !name) return null;
    const font: PackFont = typeof weight === "number" ? { ...face, name, weight } : { ...face, name };
    if (bold !== undefined) {
      const boldFace = parseFace(bold);
      if (!boldFace) return null;
      font.bold = boldFace;
    }
    fonts.push(font);
  }
  return { fonts };
}

/** Read a pack.json. null when it is not there (not uploaded yet), unreadable or not a pack. */
export async function loadFontPack(url: string): Promise<FontPack | null> {
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const pack = parseFontPack(await res.json());
    if (!pack) console.warn("Font pack ignored (unexpected content):", url);
    return pack;
  } catch (e) {
    console.warn("Font pack not loaded:", url, e);
    return null;
  }
}

/**
 * Read the pack.json of every pack folder. A pack that is not there (not uploaded yet) or is not
 * readable is left out: the others are added all the same.
 */
export async function loadFontPacks(appRoot: string, dirs: string[] = FONT_PACK_DIRS): Promise<LoadedFontPack[]> {
  const packs = await Promise.all(dirs.map((dir) => loadFontPack(appRoot + dir + FONT_PACK_MANIFEST)));
  return dirs.flatMap((dir, i) => {
    const pack = packs[i];
    return pack ? [{ dir, ...pack }] : [];
  });
}

/**
 * g_fonts_selection_bin with records added at the end. The bin is base64 of a record count
 * (uint32, little-endian) followed by the records.
 */
export function appendSelectionRecords(bin: string, records: string[]): string {
  const bytes = atob(bin);
  return btoa(
    uint32LE(readUint32LE(bytes, 0) + records.length) +
      bytes.slice(4) +
      records.map((record) => atob(record)).join(""),
  );
}

/**
 * Append the pack's fonts to the font catalog globals of an editor frame. Returns the row of the
 * first added font, which is also the number of its name tile in the font list sprite. null, with
 * nothing changed, when the catalog is not there: sdk-all.js has already read (and removed) it.
 */
export function addFontPack(win: object, pack: FontPack): number | null {
  const catalog = win as {
    __fonts_files?: unknown;
    __fonts_infos?: unknown;
    g_fonts_selection_bin?: unknown;
  };
  const files = catalog.__fonts_files;
  const infos = catalog.__fonts_infos;
  const bin = catalog.g_fonts_selection_bin;
  if (!Array.isArray(files) || !Array.isArray(infos) || typeof bin !== "string" || !bin) {
    return null;
  }
  // A name that several of the pack's fonts contain ("Freesentation" for "Freesentation 1 Thin" …
  // "Freesentation 9 Black") matches their records equally, and the editor takes the first of equal
  // matches: the record of the regular weight goes first. The order of the rows (the font list)
  // stays the pack's. A font without a weight goes after those that have one (weights are 1 to 1000).
  // The record of a family's bold file follows that of its regular file.
  const fromRegular = (font: PackFont) => (font.weight === undefined ? 1000 : Math.abs(font.weight - 400));
  let selection: string;
  try {
    selection = appendSelectionRecords(
      bin,
      [...pack.fonts]
        .sort((a, b) => fromRegular(a) - fromRegular(b))
        .flatMap((font) => (font.bold ? [font.record, font.bold.record] : [font.record])),
    );
  } catch {
    return null;
  }
  const firstRow = infos.length;
  for (const font of pack.fonts) {
    const regular = files.push(font.file) - 1;
    const bold = font.bold ? files.push(font.bold.file) - 1 : -1;
    // [name, regular file, face, italic file, face, bold file, face, bold italic file, face]:
    // a pack font is a family with a regular file and, when the pack has it, a bold file
    infos.push([font.name, regular, 0, -1, -1, bold, bold < 0 ? -1 : 0, -1, -1]);
  }
  catalog.g_fonts_selection_bin = selection;
  return firstRow;
}

/**
 * Append the fonts of every pack, in the order of the packs. Returns, for each pack that was added,
 * where its name tiles go. Empty, with nothing changed, when the catalog is not there.
 */
export function addFontPacks(win: object, packs: LoadedFontPack[]): PackTiles[] {
  const tiles: PackTiles[] = [];
  for (const pack of packs) {
    const firstRow = addFontPack(win, pack);
    // The catalog is not there: that holds for the packs after this one too
    if (firstRow === null) break;
    tiles.push({ dir: pack.dir, firstRow, count: pack.fonts.length });
  }
  return tiles;
}

/**
 * The font list draws font names from one image per language group and screen scale:
 * sdkjs/common/Images/fonts_thumbnail[_ea][@<scale>x].png.bin, tile n for catalog row n.
 * Only the end of the path is compared: the request proxy resolves the editor's relative URL
 * against the host page, so the folders before it are not the real ones.
 */
const SPRITE = /\/sdkjs\/common\/Images\/(fonts_thumbnail(?:_ea)?(?:@(?:1\.25|1\.5|1\.75|2)x)?\.png\.bin)$/;

export function spriteFileName(url: string): string | null {
  let pathname: string;
  try {
    pathname = new URL(url).pathname;
  } catch {
    return null;
  }
  return SPRITE.exec(pathname)?.[1] ?? null;
}

/** Sprite header: width, height of one tile, tile count (int32, big-endian). */
const SPRITE_HEADER = 12;

function spriteHeader(data: Uint8Array): [number, number, number] {
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  return [view.getInt32(0), view.getInt32(4), view.getInt32(8)];
}

/** Fully transparent pixels in the sprite's encoding: a 0 byte, then how many (1 to 255). */
function blankPixels(pixels: number): Uint8Array {
  const full = Math.floor(pixels / 255);
  const rest = pixels % 255;
  const out = new Uint8Array((full + (rest ? 1 : 0)) * 2);
  for (let i = 0; i < full; i++) out[i * 2 + 1] = 255;
  if (rest) out[full * 2 + 1] = rest;
  return out;
}

/**
 * The font list sprite with tiles for `count` added rows, the first of them row `firstNew`.
 * After the header a sprite is the alpha of all its tiles, top to bottom, ending exactly at the
 * last tile: more tiles are more bytes at the end and a larger count.
 * `tiles` is the pack's sprite of the same name. When it is missing or does not fit (tile size,
 * count), the rows get blank tiles: the list throws on a row that has no tile at all.
 */
export function appendSpriteTiles(
  sprite: Uint8Array,
  firstNew: number,
  count: number,
  tiles: Uint8Array | null,
): Uint8Array<ArrayBuffer> {
  if (sprite.length < SPRITE_HEADER) return new Uint8Array(sprite);
  const [width, height, have] = spriteHeader(sprite);
  if (width <= 0 || height <= 0 || have < 0) return new Uint8Array(sprite);
  const target = firstNew + count;
  let fits = false;
  if (have === firstNew && tiles && tiles.length >= SPRITE_HEADER) {
    const [w, h, n] = spriteHeader(tiles);
    fits = w === width && h === height && n === count;
  }
  if (tiles && !fits) console.warn("Font pack tiles do not fit the font list sprite: blank tiles used");
  const added =
    fits && tiles
      ? tiles.subarray(SPRITE_HEADER)
      : blankPixels(width * height * Math.max(0, target - have));
  const out = new Uint8Array(sprite.length + added.length);
  out.set(sprite);
  out.set(added, sprite.length);
  new DataView(out.buffer).setInt32(8, Math.max(have, target));
  return out;
}

/**
 * Request middleware for the editor frame: answers the font list sprite with the tiles of the
 * packs appended, pack after pack (`packs`: what addFontPacks returned). null for other requests
 * and when the sprite itself cannot be fetched: the editor's own request then goes out as before.
 */
export function createSpriteMiddleware(
  appRoot: string,
  packs: PackTiles[],
): (request: Request) => Promise<Response | null> {
  return async (request) => {
    const name = spriteFileName(request.url);
    if (!name) return null;
    try {
      const [sprite, ...tiles] = await Promise.all([
        fetch(appRoot + "/sdkjs/common/Images/" + name),
        ...packs.map((pack) => fetch(appRoot + pack.dir + "/" + name).catch(() => null)),
      ]);
      if (!sprite.ok) return null;
      let merged = new Uint8Array(await sprite.arrayBuffer());
      for (let i = 0; i < packs.length; i++) {
        const own = tiles[i];
        merged = appendSpriteTiles(merged, packs[i].firstRow, packs[i].count, own?.ok ? new Uint8Array(await own.arrayBuffer()) : null);
      }
      return new Response(merged);
    } catch {
      return null;
    }
  };
}
