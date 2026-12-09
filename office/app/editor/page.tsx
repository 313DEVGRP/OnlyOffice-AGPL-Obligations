"use client";

import { useLayoutEffect, useRef, useEffect, useState } from "react";
import { useExtracted, useLocale } from "next-intl";
import { useAppStore, useResolvedLanguage, useHasHydrated } from "@/store";
import {
  API_JS,
  APP_ROOT,
  BASE_PATH,
  getDocumentType,
  getEditorType,
  PRELOAD_HTML,
} from "@/utils/editor/utils";
import io, { MockSocket } from "@/utils/editor/socket";
import { createFetchProxy } from "@/utils/editor/fetch";
import { createXHRProxy } from "@/utils/editor/xhr";
import {
  addFontPacks,
  createSpriteMiddleware,
  loadFontPacks,
  type LoadedFontPack,
} from "@/utils/editor/font-pack";
import { DocEditor } from "@/utils/editor/types";
import { createExtensionLoader } from "@/utils/extension";
import { addRecentFile } from "@/utils/recent-files";
import { decodeLoadUri } from "@/utils/editor/loaduri";
import { editorUserFromClaims } from "@/utils/editor/me";
import {
  nodeSaveTarget,
  putNodeFile,
  saveTargetFor,
  type NodeSaveResult,
} from "@/utils/editor/node-save";
import { type ExportCapture } from "@/utils/editor/export-capture";
import { isSaveShortcut, sendPendingEdits, showParentAlert } from "@/utils/editor/save-ui";
import InstallExtensionDialog from "@/components/install-extension-dialog";

const OFFICE_ACCEPT = ".docx,.doc,.xlsx,.xls,.pptx,.ppt,.pdf";

/** "Save to server" gives up when the editor has not handed the exported file over by then. */
const SAVE_EXPORT_TIMEOUT = 120000;

/** Pick a local Office file — same types as FilePickerCard (File System Access API, else <input>). */
async function pickOfficeFile(): Promise<{
  file: File;
  handle?: FileSystemFileHandle;
} | null> {
  if ("showOpenFilePicker" in window) {
    try {
      // @ts-ignore - File System Access API types
      const [handle] = await window.showOpenFilePicker({
        types: [
          {
            description: "Office Documents",
            accept: {
              "application/vnd.openxmlformats-officedocument.wordprocessingml.document":
                [".docx"],
              "application/msword": [".doc"],
              "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet":
                [".xlsx"],
              "application/vnd.ms-excel": [".xls"],
              "application/vnd.openxmlformats-officedocument.presentationml.presentation":
                [".pptx"],
              "application/vnd.ms-powerpoint": [".ppt"],
              "application/pdf": [".pdf"],
            },
          },
        ],
        multiple: false,
      });
      return { file: await handle.getFile(), handle };
    } catch (err: any) {
      if (err?.name === "AbortError") return null;
      console.warn("File System Access API error, falling back:", err);
    }
  }
  return new Promise((resolve) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = OFFICE_ACCEPT;
    input.onchange = () => {
      const file = input.files?.[0];
      resolve(file ? { file } : null);
    };
    input.oncancel = () => resolve(null);
    input.click();
  });
}

/**
 * Keycloak login state — same check as wikiof authUserCheck: GET /auth-user/me is 200 when
 * logged in and 401 otherwise (Middle-Proxy, same origin). Any failure counts as logged out.
 * Logged in, it answers the access token claims (null when they cannot be read).
 */
async function fetchMe(): Promise<{ loggedIn: boolean; claims: unknown }> {
  try {
    const res = await fetch("/auth-user/me", { credentials: "same-origin" });
    if (!res.ok) return { loggedIn: false, claims: null };
    return { loggedIn: true, claims: await res.json().catch(() => null) };
  } catch {
    return { loggedIn: false, claims: null };
  }
}

/** What the notice dialog tells the user: a feature not open yet, or how "Save to server" went. */
type Notice = "open" | "saving" | "cannotSave" | NodeSaveResult;

export default function Page() {
  const t = useExtracted();
  const importLabel = t("Import");
  const saveLabel = t("Save to server");
  const versionLabel = t("Check version");
  const noticeText: Record<Notice, string> = {
    open: t("This feature opens on 2026-12-12."),
    saving: t("Saving to the server..."),
    saved: t("Saved to the server."),
    cannotSave: t(
      "This document cannot be saved to the server. Use File > Download as to keep it on your PC.",
    ),
    login: t(
      "You are logged out. Log in again and save. To keep your changes now, use File > Download as.",
    ),
    failed: t(
      "Could not save to the server. Try again later, or use File > Download as to keep your changes.",
    ),
  };
  const server = useAppStore((state) => state.server);
  const language = useResolvedLanguage();
  // I18nProvider loads the locale's messages asynchronously and starts with English.
  // The editor reads importLabel/saveLabel once when it is created, so wait for them.
  const messagesReady = useLocale() === language;
  const theme = useAppStore((state) => state.theme);
  const hasHydrated = useHasHydrated();
  const isDirty = useRef(false);
  const [showInstallHint, setShowInstallHint] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(null);
  const tryDirectRef = useRef<(() => Promise<void>) | null>(null);

  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (isDirty.current) {
        e.preventDefault();
        e.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => {
      window.removeEventListener("beforeunload", handleBeforeUnload);
    };
  }, []);

  useLayoutEffect(() => {
    if (!hasHydrated || !messagesReady) return;

    const apiUrl = APP_ROOT + API_JS;
    const searchParams = new URLSearchParams(window.location.search);

    const fileId = searchParams.get("fileId");
    const newDoc = searchParams.get("new");
    const fileUrl = searchParams.get("url");
    const paramEditing = searchParams.get("editing");
    const paramLang = searchParams.get("lang");
    const paramTheme = searchParams.get("theme");

    // Mobile editors cannot edit in the Community build (they warn "errorOpensource" when not
    // opened in view mode), so a phone or tablet always gets a read-only page.
    const editing =
      getEditorType() !== "mobile" &&
      (paramEditing === null ? true : paramEditing !== "0");
    const lang = paramLang || language;
    const uiTheme = paramTheme || theme;

    // ?loaduri=: open this same-origin file from the start (takes priority over ?new= / ?url=),
    // so the editor boots once with the file instead of a blank document first
    const loadUri = searchParams.get("loaduri");
    const loadUriPath = decodeLoadUri(loadUri);
    if (loadUri !== null && !loadUriPath) {
      console.error("Invalid loaduri:", loadUri);
      window.history.replaceState(null, "", window.location.pathname);
    }

    let editor: DocEditor | null = null;
    const me = fetchMe();
    const loggedIn = me.then((m) => m.loggedIn);
    // "Save to server" (tab row button, Ctrl+S) exists only on a logged-in page that can edit,
    // and not before the login check has answered
    let saveAllowed = false;
    loggedIn.then((ok) => {
      saveAllowed = ok && editing;
    });

    // Extra fonts on the asset server (the font packs, FONT_PACK_DIRS), read once per page. A pack
    // that is not uploaded adds nothing, and while the packs have not answered yet the editor gets
    // no extra fonts, as before.
    let fontPacks: LoadedFontPack[] | undefined; // undefined: not answered yet
    loadFontPacks(APP_ROOT).then((packs) => {
      fontPacks = packs;
    });

    // How a save goes is shown in the notice slot of the page the editor is embedded in (wikiof),
    // with the time so that a repeated result reads as a new one. On its own the editor uses its dialog.
    const report = (result: Notice) => {
      const time = new Date().toTimeString().slice(0, 8);
      if (!showParentAlert(window, noticeText[result] + " " + time)) setNotice(result);
    };

    // Workspace node the page was opened for (?loaduri=), kept for the page's life. Only a page
    // opened from a node has one: new, local and read-only documents are never written to a node.
    const node = editing ? nodeSaveTarget(loadUriPath) : null;
    // Where "Save to server" writes the current document: the node, or null when this document must
    // not go there (it did not load, or it was imported from a file of another kind).
    let nodeTarget = node;
    let documentReady = false;
    // Edits so far: a save only clears the leave warning when nothing changed after its export
    let edits = 0;
    // The save in progress (its export capture). A save that was given up is no longer this one,
    // so whatever it reports later is ignored.
    let saving: ExportCapture | null = null;
    let saveTimer: ReturnType<typeof setTimeout> | undefined;
    // The document has edits that are not on the server: a blinking dot on the "Save to server"
    // button. Kept here, not on the button: every editor iframe (File > Import) gets a new button.
    let unsaved = false;
    // A file of the node's kind was imported: the dot comes on once that document is open
    let unsavedOnReady = false;
    let saveButton: HTMLElement | null = null;
    const markUnsaved = (on: boolean) => {
      unsaved = on;
      saveButton?.classList.toggle("dt-unsaved", on);
    };

    const finishSave = (capture: ExportCapture, result: Notice) => {
      if (capture !== saving) return;
      saving = null;
      clearTimeout(saveTimer);
      report(result);
    };

    // "Save to server" (tab row button, Ctrl+S): export the document in its own format through the
    // public API and PUT the file to its node. The export goes to the capture instead of a PC download.
    const saveToServer = () => {
      if (saving) return;
      // Not before the document is open: an empty or half-loaded editor must not overwrite the node
      const target = documentReady ? nodeTarget : null;
      if (!target || !editor) {
        report("cannotSave");
        return;
      }
      const capture: ExportCapture = {
        ext: target.ext,
        onData: async (data) => {
          // Too late: this save was already reported as failed
          if (capture !== saving) return;
          clearTimeout(saveTimer);
          const editsAtExport = edits;
          const result = await putNodeFile(target, data);
          if (result === "saved" && edits === editsAtExport) {
            isDirty.current = false;
            markUnsaved(false);
          }
          finishSave(capture, result);
        },
        onError: (error) => {
          console.error("Export for Save to server failed:", error);
          finishSave(capture, "failed");
        },
      };
      saving = capture;
      report("saving");
      // The export may never start, or never complete: do not wait for it forever
      saveTimer = setTimeout(() => {
        server.cancelExportCapture(capture);
        finishSave(capture, "failed");
      }, SAVE_EXPORT_TIMEOUT);
      server.captureNextExport(capture);
      editor.downloadAs(target.ext);
    };

    MockSocket.on("connect", server.handleConnect);
    MockSocket.on("disconnect", server.handleDisconnect);

    const onAppReady = () => {
      const iframe = document.querySelector<HTMLIFrameElement>(
        'iframe[name="frameEditor"]',
      );
      const win = iframe?.contentWindow as typeof window;
      const iframeDoc = iframe?.contentDocument;
      if (!iframeDoc || !win) {
        throw new Error("Iframe not loaded");
      }

      const xhr = createXHRProxy(win.XMLHttpRequest);
      const fetchProxy = createFetchProxy(win);
      const _Worker = win.Worker;

      xhr.use((request: Request) => {
        return server.handleRequest(request);
      });
      fetchProxy.use((request: Request) => {
        return server.handleRequest(request);
      });
      // The packs' fonts join the editor's font catalog, and their name tiles the font list
      // sprite: only while sdk-all.js has not read the catalog yet (it reads it once). Otherwise
      // neither changes.
      const packTiles = fontPacks ? addFontPacks(win, fontPacks) : [];
      if (packTiles.length) {
        xhr.use(createSpriteMiddleware(APP_ROOT, packTiles));
      } else if (fontPacks?.length) {
        console.warn("Font pack not added: the editor had already read its font catalog");
      } else if (fontPacks === undefined) {
        console.warn("Font pack not added: it had not loaded when the editor started");
      }
      Object.assign(win, {
        io: io,
        XMLHttpRequest: xhr,
        fetch: fetchProxy,
        Worker: function (url: string, options?: WorkerOptions) {
          // Root-relative URLs stay on this origin as before. Others (e.g. the spell worker's
          // "../../../../sdkjs/...") are relative to the iframe document. The editor assets are
          // self-hosted under APP_ROOT, so they resolve to this origin; anything that still
          // resolves elsewhere is mapped to the same path under our BASE_PATH (workers must be
          // same-origin).
          if (url.startsWith("/") && !url.startsWith("//")) {
            return new _Worker(new URL(url, location.origin).href, options);
          }
          const u = new URL(url, iframeDoc.baseURI);
          return new _Worker(
            u.origin === location.origin
              ? u.href
              : location.origin + BASE_PATH + u.pathname + u.search,
            options,
          );
        },
      });

      // File > Import reuses the editor's close item (see customization.close). The same flag
      // also adds an X button to the editor header — hide it, and give the menu item the
      // "Open..." icon instead of the close icon (sprite offsets of app.css btn-open, v9.3).
      const style = iframeDoc.createElement("style");
      style.textContent =
        "#slot-btn-close{display:none!important}" +
        "#fm-btn-close .btn-close{background-position:var(--button-small-normal-icon-offset-x,0) -2920px}" +
        ".theme-icons-cls-mod2 #fm-btn-close .btn-close{background-position:var(--button-small-normal-icon-offset-x,0) -3504px}" +
        // The editor's own header save button (a PC download here) gives way to "Save to server"
        "#slot-btn-dt-save{display:none!important}" +
        // The editor's own user icon ("Me", .color-user-name): not shown. Hidden together with its
        // slot, which keeps its width (nothing beside it moves) and no longer answers the mouse
        // (the editor puts a name tooltip on it).
        ".btn-current-user,.slot-btn-user-name{visibility:hidden!important}" +
        // Quick access tools (undo, redo, ...: the first group of the title bar): 18px from the left
        // edge, where the first tab starts. Only that group: the editor has other .hedset groups.
        "#box-document-title > .extra + .hedset{margin-left:18px}" +
        // Tab row "Save to server", "Check version": the look of the former header buttons
        // (text label to the left of the icon). The item is not an editor tab: no tab hover bar, and
        // it must not shift the tabs. The 7px bottom margin lifts the buttons 3.5px (they are centered
        // in the row); under the title bar the tab list clips their top 1.5px.
        "#tab-btn-dt{align-items:center;vertical-align:top}" +
        "#tab-btn-dt:hover{background-color:transparent;box-shadow:none}" +
        "#tab-btn-dt::after{display:none}" +
        "#tab-btn-dt .btn-header{width:auto;padding:0 6px;display:inline-flex;align-items:center;background-color:white;margin-left:10px;margin-bottom:7px;box-shadow:var(--shadow-toolbar,none)}" +
        "#tab-btn-dt .btn-header::before{margin-right:4px;white-space:nowrap;font-size:12px;font-weight:500}" +
        "#tab-btn-dt-version{margin-right:10px}" +
        "#tab-btn-dt-save::before{content:" + JSON.stringify(saveLabel) + "}" +
        "#tab-btn-dt-version::before{content:" + JSON.stringify(versionLabel) + "}" +
        // Unsaved edits: a blinking red dot at the top right of the "Save to server" icon. Drawn on
        // the button, not on the icon: the editor hides that icon on screens scaled 250 % and up.
        // A fixed red: the button is white in every theme.
        "#tab-btn-dt-save{position:relative}" +
        "#tab-btn-dt-save.dt-unsaved::after{content:'';position:absolute;top:2px;inset-inline-end:7px;width:6px;height:6px;border-radius:50%;background-color:#ef4444;box-shadow:0 0 0 1px #fff;animation:dt-unsaved-blink 1s ease-in-out infinite}" +
        "@keyframes dt-unsaved-blink{50%{opacity:0}}" +
        "@media (prefers-reduced-motion:reduce){#tab-btn-dt-save.dt-unsaved::after{animation:none}}";
      iframeDoc.head.appendChild(style);

      // "Save to server" · "Check version" in the tab row, right of the Plugins tab, with
      // the header button look. Not an editor tab (no "ribtab" class): on those the editor switches
      // panels and folds the toolbar on a double click. Check version only shows a notice.
      const actions = iframeDoc.createElement("li");
      actions.id = "tab-btn-dt";
      actions.setAttribute("role", "none");
      const addAction = (id: string, icon: string, label: string, onClick: () => void) => {
        const button = iframeDoc.createElement("button");
        button.type = "button";
        button.id = id;
        button.className = "btn btn-header";
        button.setAttribute("aria-label", label);
        button.innerHTML = '<i class="icon toolbar__icon icon--inverse ' + icon + '">&nbsp;</i>';
        button.addEventListener("click", onClick);
        actions.append(button);
      };
      // A read-only page has nothing to save
      if (editing) addAction("tab-btn-dt-save", "btn-save", saveLabel, saveToServer);
      // The new button shows the dot as it stands (a read-only page has no button)
      saveButton = actions.querySelector<HTMLElement>("#tab-btn-dt-save");
      markUnsaved(unsaved);
      addAction("tab-btn-dt-version", "btn-version-history", versionLabel, () => setNotice("open"));
      // Keep the caret in the document: typing and Ctrl+S after a click still go to the editor
      actions.addEventListener("mousedown", (e) => e.preventDefault());

      // The tab row is rendered after onAppReady (the mobile editor has none)
      const placeActions = () => {
        const tabs = iframeDoc.querySelector<HTMLElement>("section.tabs > ul");
        const strip = tabs?.parentElement;
        if (!tabs || !strip) return false;
        // Right of the Plugins tab, also when the editor adds that tab later; last when there is none.
        // Does nothing when already in place, so its own move does not run it again.
        const place = () => {
          const plugins = tabs.querySelector('a[data-tab="plugins"]')?.parentElement;
          if (plugins) {
            if (plugins.nextElementSibling !== actions) plugins.after(actions);
          } else if (tabs.lastElementChild !== actions) {
            tabs.append(actions);
          }
        };
        // The editor shows its tab scroll arrows (class "short" on the strip) only when its own tabs
        // do not fit, and drops the class when they do. Ask for the arrows when the buttons do not
        // fit. Only when the class is missing: setting it again would run the observer forever.
        const fit = () => {
          if (!strip.classList.contains("short") && tabs.scrollWidth > tabs.clientWidth) {
            strip.classList.add("short");
          }
        };
        // Again whenever the editor adds a tab (the row may only overflow once Plugins is there),
        // the row gets narrower (window resize, header buttons appearing beside it) or the editor
        // drops the class
        const arrange = () => {
          place();
          fit();
        };
        arrange();
        new MutationObserver(arrange).observe(tabs, { childList: true });
        // Not inside the resize callback: a layout change there ends in a "ResizeObserver loop" error
        // event, which the editor takes for a document error (warning dialog)
        new win.ResizeObserver(() => win.requestAnimationFrame(fit)).observe(tabs);
        new MutationObserver(fit).observe(strip, { attributes: true, attributeFilter: ["class"] });
        return true;
      };
      if (getEditorType() !== "mobile" && !placeActions()) {
        const observer = new MutationObserver(() => {
          if (placeActions()) observer.disconnect();
        });
        observer.observe(iframeDoc.body, { childList: true, subtree: true });
      }

      // Not logged in (Keycloak): hide the tab row "Save to server" button and File > Save.
      // Hidden until the login check says otherwise. "Check version" stays visible either way.
      const hideSave = iframeDoc.createElement("style");
      hideSave.textContent = "#tab-btn-dt-save,#fm-btn-save{display:none!important}";
      iframeDoc.head.appendChild(hideSave);
      loggedIn.then((ok) => {
        if (ok) hideSave.remove();
      });

      // Ctrl+S saves to the server, like the button. The capture phase on the iframe window runs
      // before every editor handler, so the editor's own save (a PC download here) does not start.
      // Where "Save to server" has nothing to save (logged out, read-only, a new or local document,
      // a file of another kind, still loading) the editor keeps the key. File > Save is left as it is.
      win.addEventListener(
        "keydown",
        (e) => {
          if (!saveAllowed || !documentReady || !nodeTarget || !isSaveShortcut(e)) return;
          e.preventDefault();
          e.stopImmediatePropagation();
          if (!e.repeat) saveToServer();
        },
        true,
      );

      // const script = iframeDoc.createElement("script");
      // script.src = apiUrl;
      // iframeDoc.body.appendChild(script);
    };

    // Reopen the editor with this file in place (File > Import)
    const openInEditor = async (file: File) => {
      nodeTarget = null;
      documentReady = false;
      // The dot was for the document being replaced. Counting the import as an edit keeps a save
      // of that document that is still on its way from clearing the dot of the imported one.
      unsavedOnReady = false;
      markUnsaved(false);
      edits++;
      if (saving && server.cancelExportCapture(saving)) finishSave(saving, "failed");
      const { documentType } = await server.open(file);
      // A file of the node's kind becomes a new version of that node, whatever its name. Another
      // kind is never saved over it: the editor cannot export it in the node's format.
      nodeTarget = saveTargetFor(node, documentType);
      // Not on the server yet: "Save to server" would make it a new version of the node
      unsavedOnReady = nodeTarget !== null;
      // Drop ?new= / ?url= / ?loaduri= so a reload does not reopen the previous document source.
      // A node page keeps ?loaduri=: it still saves to that node, so a reload reopens the node.
      if (!node) window.history.replaceState(null, "", window.location.pathname);
      editor?.destroyEditor?.();
      isDirty.current = false;
      createEditor();
    };

    // File > Import: pick a local file and reopen the editor with it in place
    // (same steps as picking a file on the home screen: recent list + server.open).
    const importFile = async () => {
      const picked = await pickOfficeFile();
      if (!picked) return;
      if (picked.handle) {
        try {
          await addRecentFile(picked.handle);
        } catch (error) {
          console.error("Failed to add to recent files:", error);
        }
      }
      await openInEditor(picked.file);
    };

    const createEditor = () => {
      const doc = server.getDocument();
      const user = server.getUser();
      const documentType = getDocumentType(doc.fileType);

      server.setClient({
        buildVersion: window.DocsAPI!.DocEditor.version(),
      });
      editor = new window.DocsAPI!.DocEditor("placeholder", {
        document: {
          fileType: doc.fileType,
          key: doc.key,
          title: doc.title,
          url: doc.url,
          // Skip web-apps' PDF form check page (apps/common/index.html): it POSTs
          // ../../../../downloadfile/<key> before our XHR proxy exists, which 404s and then
          // falls back to pdfeditor anyway. false = open pdfeditor/main directly (same result).
          // api.js overrides this for non-PDF types (isForm = isPdf ? isForm : !!oldForm).
          // ONLYOFFICE form PDFs are therefore opened as plain PDFs, as before (the check always
          // failed). Revisit this if /downloadfile is ever served or form filling is wanted.
          isForm: false,

          permissions: {
            edit: editing && doc.fileType !== "pdf",
            chat: false,
            rename: editing,
            protect: editing,
            review: false,
            print: false,
          },
        },
        documentType: documentType,
        editorConfig: {
          mode: editing ? "edit" : "view",
          lang: lang,
          coEditing: {
            mode: "fast",
            change: false,
          },
          user: {
            ...user,
          },
          customization: {
            uiTheme: uiTheme,
            features: {
              spellcheck: {
                change: false,
              },
            },
            // Hide the editor header logo (app.js adds "hidden" to #header-logo).
            // Leaving `logo` out would show the default ONLYOFFICE logo instead.
            logo: {
              visible: false,
            },
            // Web editors have no File > Open (desktop app only). The close item is the
            // documented hook with a custom caption; onRequestClose opens the file picker.
            close: {
              visible: true,
              text: importLabel,
            },
          },
        },
        events: {
          onRequestClose: () => {
            importFile();
          },
          onAppReady: async (e: unknown) => {
            console.log("App ready", e, editor);
            onAppReady();
          },
          onDocumentReady: (e: unknown) => {
            console.log("Document ready", e);
            documentReady = true;
            if (unsavedOnReady && nodeTarget) markUnsaved(true);
            unsavedOnReady = false;
          },
          onDocumentStateChange: (e: { data: boolean; target: unknown }) => {
            console.log("Document state change", e);
            if (e.data) {
              isDirty.current = true;
              edits++;
              // Only where "Save to server" can save, and so clear the dot again
              if (documentReady && nodeTarget) markUnsaved(true);
            }
          },
          onRequestOpen: (e: unknown) => {
            console.log("onRequestOpen", e);
          },
          onError: (e: unknown) => {
            console.log("Error", e);
            // The editor refused the export for "Save to server" (it had not started yet)
            if (saving && server.cancelExportCapture(saving)) finishSave(saving, "failed");
          },
          onInfo: (e: unknown) => {
            console.log("Info", e);
          },
          onWarning: (e: unknown) => {
            console.log("onWarning", e);
          },
          onRequestSaveAs: (e: unknown) => {
            console.log("onRequestSaveAs", e);
          },
          onSaveDocument: (e: unknown) => {
            console.log("onSaveDocument", e);
            isDirty.current = false;
          },
          onDownloadAs: (e: unknown) => {
            console.log("onDownloadAs", e);
            // The export of a "Save to server" has ended. The editor reports an edit only when it has
            // none pending, and it keeps its edits pending for up to 2 s: an edit made right after
            // this save would go unreported (no dot, no leave warning) while it is not in the saved
            // file. Have the pending ones sent now, so that the next edit is reported.
            sendPendingEdits(
              document.querySelector<HTMLIFrameElement>('iframe[name="frameEditor"]')?.contentWindow,
            );
          },
          onSave: (e: unknown) => {
            console.log("onSave", e);
            isDirty.current = false;
          },
          writeFile: async (e: unknown) => {
            console.log("writeFile", e);
            isDirty.current = false;
          },
        },
        type: getEditorType(),
        width: "100%",
        height: "100%",
      });
      Object.assign(window, {
        editor,
      });
      return editor;
    };

    // The first editor is created once /auth-user/me has answered (asked at the start, while
    // api.js loads): comments and the participant list carry the signed-in user's
    // preferred_username instead of the default "Me". Later editors (File > Import) keep it.
    const createFirstEditor = () => {
      me.then(({ claims }) => {
        const user = editorUserFromClaims(claims);
        if (user) server.setUser(user);
        createEditor();
      });
    };

    const loadEditor = () => {
      if (window.DocsAPI && window.DocsAPI.DocEditor) {
        createFirstEditor();
        return;
      }
      let script = document.querySelector<HTMLScriptElement>(
        `script[src="${apiUrl}"]`,
      );
      if (!script) {
        script = document.createElement("script");
        script.src = apiUrl;
        document.head.appendChild(script);
      }
      script.onload = () => {
        createFirstEditor();
      };
      script.onerror = (e) => {
        console.error("Failed to load DocsAPI script", e);
      };
    };

    const init = async () => {
      if (loadUriPath) {
        // Download and convert while the editor boots; the editor waits for it when it asks for the document
        server.openUrl(loadUriPath, {
          loader: async (path: string) => {
            const res = await fetch(path);
            if (!res.ok) {
              // Nothing was loaded: saving would overwrite the node with an empty document
              nodeTarget = null;
              throw new Error("Failed to load loaduri file: " + path + " HTTP " + res.status);
            }
            return res.arrayBuffer();
          },
        })
      } else if (newDoc) {
        server.openNew(newDoc)
      }
      if (!loadUriPath && fileUrl && !fileId) {
        const { loader, tryDirect } = createExtensionLoader({
          onWaiting: () => setShowInstallHint(true),
          onReady: () => setShowInstallHint(false),
        });
        tryDirectRef.current = tryDirect;
        server.openUrl(fileUrl, {
          fileType: searchParams.get("fileType") || '',
          fileName: searchParams.get("fileName") || '',
          loader,
        })
      }
      loadEditor()
    }

    init()

    return () => {
      MockSocket.off("connect", server.handleConnect);
      MockSocket.off("disconnect", server.handleDisconnect);
      server.cancelExportCapture();
      clearTimeout(saveTimer);
      editor?.destroyEditor?.();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasHydrated, messagesReady]);

  return (
    <>
    <InstallExtensionDialog
      open={showInstallHint}
      onClose={() => setShowInstallHint(false)}
      onTryDirect={tryDirectRef.current || undefined}
    />
    {notice && (
      <div
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 backdrop-blur-sm"
        onClick={() => setNotice(null)}
      >
        <div
          role="dialog"
          aria-modal="true"
          className="w-[360px] bg-popover rounded-2xl shadow-2xl ring-1 ring-foreground/10 px-8 pt-8 pb-6 flex flex-col items-center"
          onClick={(e) => e.stopPropagation()}
        >
          <p className="text-sm text-foreground text-center leading-relaxed">
            {noticeText[notice]}
          </p>
          <button
            autoFocus
            onClick={() => setNotice(null)}
            className="mt-6 w-full px-4 py-2.5 bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 transition-colors text-sm font-medium"
          >
            {t("OK")}
          </button>
        </div>
      </div>
    )}
    <div>
      <div className="w-screen h-screen">
        <div id="placeholder">
          <iframe
            className="w-0 h-0 hidden"
            src={APP_ROOT + PRELOAD_HTML}
          ></iframe>
        </div>
      </div>
    </div>
    </>
  );
}
