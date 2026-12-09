/**
 * "Save to server": a document opened from a workspace node (?loaduri=) is saved back to that node.
 * PUT /auth-user/hub/workspaces/{workspace}/node/{nodeSeq} — the gateway (Middle-Proxy) checks the
 * login and strips /auth-user/hub, Broker-Hub stores the body as the node file (X-File-Ext required).
 */
export type NodeSaveTarget = { url: string; ext: string };
export type NodeSaveResult = "saved" | "login" | "failed";

const NODE_PATH =
  /^\/auth-user\/hub\/workspaces\/([A-Za-z0-9-]+)\/node\/([0-9]{1,18})\.([A-Za-z]+)$/;

// Formats the editor writes back as they are: doc · xls · ppt export as OOXML. A pdf exports its
// annotations applied to the PDF as it was opened (EditorServer, "savefromorigin").
const CONTENT_TYPES: Record<string, string> = {
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  pdf: "application/pdf",
};

/** decodeLoadUri() result → the node to save to, or null when the document has no server node. */
export function nodeSaveTarget(path: string | null): NodeSaveTarget | null {
  const match = path ? NODE_PATH.exec(path) : null;
  if (!match) return null;
  const ext = match[3].toLowerCase();
  if (!Object.hasOwn(CONTENT_TYPES, ext)) return null;
  return { url: `/auth-user/hub/workspaces/${match[1]}/node/${match[2]}`, ext };
}

// Editor kind (utils getDocumentType) of each node format
const DOCUMENT_TYPES: Record<string, string> = {
  docx: "word",
  xlsx: "cell",
  pptx: "slide",
  pdf: "pdf",
};

/**
 * File > Import on a node page: the node a document of this editor kind (getDocumentType) is
 * saved to. Only the node's own kind — the editor cannot export another kind in the node's format.
 */
export function saveTargetFor(
  node: NodeSaveTarget | null,
  documentType: string,
): NodeSaveTarget | null {
  return node && DOCUMENT_TYPES[node.ext] === documentType ? node : null;
}

/** PUT the file to its node. Never throws. 401 or a login redirect → "login". */
export async function putNodeFile(
  target: NodeSaveTarget,
  data: Uint8Array,
): Promise<NodeSaveResult> {
  try {
    const res = await fetch(target.url, {
      method: "PUT",
      credentials: "same-origin",
      // A redirect to the login page must not be followed and taken for a successful save
      redirect: "manual",
      headers: {
        "X-File-Ext": target.ext,
        "Content-Type": CONTENT_TYPES[target.ext],
      },
      body: new Blob([data as Uint8Array<ArrayBuffer>]),
    });
    if (res.ok) return "saved";
    if (res.status === 401 || res.type === "opaqueredirect") return "login";
    console.error("Save to server failed: HTTP " + res.status, target.url);
    return "failed";
  } catch (error) {
    console.error("Save to server failed:", error);
    return "failed";
  }
}
