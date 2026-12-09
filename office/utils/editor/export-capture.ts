/** Receives one export (docEditor.downloadAs) instead of the PC download — e.g. "Save to server". */
export type ExportCapture = {
  /** Output file extension to wait for, e.g. "docx" */
  ext: string;
  onData: (data: Uint8Array) => void;
  onError: (error: unknown) => void;
};

/**
 * Holds the capture that waits for the next export started through docEditor.downloadAs().
 * Exports from the editor's own menus and its Save (Ctrl+S) are never taken: only the API call
 * marks its /downloadas request with isSaveAs (web-apps 9.3.0-138, onDownloadAs).
 */
export class ExportCaptureSlot {
  private capture: ExportCapture | null = null;
  // The export the capture waits for has started: its result goes to the capture
  private bound = false;

  /** Wait for the next API export of capture.ext. One export only. */
  set(capture: ExportCapture) {
    this.capture = capture;
    this.bound = false;
  }

  /** Drop the capture (or only this one) if its export has not started. True when one was dropped. */
  cancel(capture?: ExportCapture) {
    if (!this.capture || this.bound || (capture && capture !== this.capture)) {
      return false;
    }
    this.capture = null;
    return true;
  }

  /** An export starts: bind the waiting capture to it when it is the API export of that type. */
  bind(cmd: { title?: string; isSaveAs?: unknown }) {
    if (this.bound) {
      // The export the capture was bound to never completed
      this.capture?.onError(new Error("Export restarted"));
      this.capture = null;
      this.bound = false;
    }
    if (this.capture) {
      const title = cmd.title || "";
      const ext = title.includes(".") ? title.split(".").pop()!.toLowerCase() : "";
      this.bound = cmd.isSaveAs === true && ext === this.capture.ext;
    }
  }

  /** The capture bound to the export that just completed, or null for a normal download. */
  take() {
    if (!this.bound) return null;
    const capture = this.capture;
    this.capture = null;
    this.bound = false;
    return capture;
  }
}
