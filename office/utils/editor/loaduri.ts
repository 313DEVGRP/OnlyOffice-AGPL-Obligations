/** File types ?loaduri= may open — same list as File > Import (OFFICE_ACCEPT, app/editor/page.tsx). */
const LOADURI_EXTS = ["docx", "doc", "xlsx", "xls", "pptx", "ppt", "pdf"];

/**
 * ?loaduri= → same-origin root-relative path. "_" separates segments, the last "-" of the
 * last segment is the extension dot: "auth-anon_api_hub_file_intro-pptx" → "/auth-anon/api/hub/file/intro.pptx".
 * Only [A-Za-z0-9-] segments are accepted, so "//", ":", "%", "." and ".." can never appear.
 * Returns null for anything else.
 */
export function decodeLoadUri(value: string | null): string | null {
  if (!value || !/^[A-Za-z0-9-]+(_[A-Za-z0-9-]+)*$/.test(value)) return null;
  const segments = value.split("_");
  const last = segments.pop()!;
  const dash = last.lastIndexOf("-");
  const ext = last.slice(dash + 1);
  if (dash < 1 || !LOADURI_EXTS.includes(ext.toLowerCase())) return null;
  return "/" + [...segments, last.slice(0, dash) + "." + ext].join("/");
}
