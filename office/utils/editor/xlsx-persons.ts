import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";

const PERSONS_PART = /^xl\/persons\/[^/]+\.xml$/;
const PERSON_ID = /(<person\b[^>]*?\sid=")(\{[0-9A-Fa-f-]+\})(")/g;

/**
 * An xlsx whose person ids (xl/persons/*.xml) are lower-cased. x2t writes a person's id in upper
 * case and the threaded comments' personId in lower case; reading the file back it matches them
 * case-sensitively, finds no person, and shows a cell comment's author as the legacy "tc={…}".
 * GUIDs are case-insensitive, so the lower-cased ids name the same persons (Excel reads them
 * either way). Returns the input itself when nothing changes or it is not a readable zip.
 */
export function fixXlsxPersonIds(data: Uint8Array): Uint8Array {
  let files: Record<string, Uint8Array>;
  try {
    files = unzipSync(data);
  } catch {
    return data;
  }
  let changed = false;
  for (const name of Object.keys(files)) {
    if (!PERSONS_PART.test(name)) continue;
    const xml = strFromU8(files[name]);
    const fixed = xml.replace(PERSON_ID, (_, head: string, id: string, tail: string) => head + id.toLowerCase() + tail);
    if (fixed !== xml) {
      files[name] = strToU8(fixed);
      changed = true;
    }
  }
  return changed ? zipSync(files) : data;
}
