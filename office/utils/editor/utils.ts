import { DocumentType } from "./types";

export function getFileExt(name: string) {
  const type = name.split(".").pop() || "";
  return type.toLowerCase();
}

export enum AppType {
  word = 1,
  slide = 3,
  cell = 2,
  draw = 4,
  pdf = 5,
}

export const docTypeMap = {
  // Document
  docx: AppType.word,
  doc: AppType.word,
  odt: AppType.word,
  rtf: AppType.word,
  txt: AppType.word,
  html: AppType.word,
  mht: AppType.word,
  epub: AppType.word,
  fb2: AppType.word,
  mobi: AppType.word,
  docm: AppType.word,
  dotx: AppType.word,
  dotm: AppType.word,
  oform: AppType.word,
  docxf: AppType.word,

  // Presentation
  pptx: AppType.slide,
  ppt: AppType.slide,
  odp: AppType.slide,
  ppsx: AppType.slide,
  pptm: AppType.slide,
  ppsm: AppType.slide,
  potx: AppType.slide,
  potm: AppType.slide,
  otp: AppType.slide,
  odg: AppType.slide,

  // Spreadsheet
  xlsx: AppType.cell,
  xls: AppType.cell,
  ods: AppType.cell,
  csv: AppType.cell,
  xlsm: AppType.cell,
  xltx: AppType.cell,
  xltm: AppType.cell,
  xlsb: AppType.cell,
  ots: AppType.cell,

  // Draw
  vsdx: AppType.draw,
  vssx: AppType.draw,
  vstx: AppType.draw,
  vsdm: AppType.draw,
  vssm: AppType.draw,
  vstm: AppType.draw,

  // PDF
  pdf: AppType.pdf,
};

export function getDocumentType(ext: string) {
  const code = docTypeMap[ext.toLowerCase() as keyof typeof docTypeMap];
  const type = AppType[code] as DocumentType;
  return type || DocumentType.Word;
}

/** Returns the URL for creating a new document of the given type. */
export function getNewUrl(type: string) {
  return `/editor?new=${type}`;
}

/** Context root (next.config basePath). Next does not prefix plain asset URLs, so prepend this. */
export const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH || "";

/**
 * ONLYOFFICE editor assets (official onlyoffice/documentserver 9.3.0-138: web-apps · sdkjs · fonts).
 * Not in this repo (about 1GB) — nginx serves them from /nfs/allinone/nginx/office-assets/v9.3.0-138.
 */
export const APP_ROOT =
  BASE_PATH + (process.env.NEXT_PUBLIC_APP_ROOT || "/v9.3.0-138");
export const PRELOAD_HTML = "/web-apps/apps/api/documents/preload.html";
/**
 * Everything under APP_ROOT is served as immutable (cached for a year). api.js had to be fixed in
 * place once (2026-11-27: hash-substituted copy → template), so its URL carries a revision that
 * makes browsers holding the old file fetch it again. Bump it if api.js is ever replaced in place.
 */
export const API_JS = "/web-apps/apps/api/documents/api.js?v=2";

/**
 * Phones and tablets need the mobile editors (apps/<editor>/mobile): the desktop ones do not fit a
 * small touch screen. Same User-Agent test as the official ONLYOFFICE integration example
 * (document-server-integration, nodejs config "mobileRegEx"), which sets type "mobile" from it.
 */
const MOBILE_UA =
  /android|avantgo|playbook|blackberry|blazer|compal|elaine|fennec|hiptop|iemobile|ip(hone|od|ad)|iris|kindle|lge |maemo|midp|mmp|opera m(ob|in)i|palm( os)?|phone|p(ixi|re)\/|plucker|pocket|psp|symbian|treo|up\.(browser|link)|vodafone|wap|windows (ce|phone)|xda|xiino/i;

export function getEditorType(): "mobile" | "desktop" {
  const nav = globalThis.navigator;
  const ua = nav?.userAgent || "";
  // iPadOS 13+ Safari sends a Macintosh User-Agent; a real Mac reports no touch points.
  const isIPadOS = /Macintosh/.test(ua) && (nav?.maxTouchPoints || 0) > 1;
  return MOBILE_UA.test(ua) || isIPadOS ? "mobile" : "desktop";
}
