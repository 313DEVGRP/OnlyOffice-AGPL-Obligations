interface DocEditorConstructor {
  new(id?: string, config: any): DocEditor;
  static defaultConfig: any;
  static version(): string;
  static warmUp(id?: string): void;
}

interface Window {
  DocsAPI?: {
    DocEditor: DocEditorConstructor;
  };
}

// brotli@1.3.3 ships no types — pure-JS decoder used by the x2t worker
declare module "brotli/decompress" {
  export default function decompress(
    buffer: Uint8Array,
    outputSize?: number,
  ): Uint8Array<ArrayBuffer>;
}
