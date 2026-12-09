import type { XHRMiddleware } from "./xhr";

export type FetchProxy = typeof fetch & {
  use(middleware: XHRMiddleware): void;
  clearMiddlewares(): void;
};

/**
 * Creates a fetch proxy function that supports middleware
 * @param BaseFetch The original fetch function
 * @returns The enhanced fetch function
 */
export function createFetchProxy(
  target: (Window & { fetch: typeof fetch }) | typeof fetch = globalThis.fetch,
): FetchProxy {
  const middlewares: XHRMiddleware[] = [];
  const BaseFetch =
    typeof target === "function" ? target : target.fetch.bind(target);
  // `new Request()` here resolves relative URLs against this (parent) document, but the
  // target window's own <base href> points at the editor server. Resolve path-relative
  // URLs ("resources/..", "../..") against it; root-relative ("/...") stay as they were.
  const baseURI =
    typeof target === "function" ? undefined : target.document.baseURI;
  const isPathRelative = (s: string) => !/^([a-z][a-z0-9+.-]*:|\/)/i.test(s);

  const proxy = (async (input: RequestInfo | URL, init?: RequestInit) => {
    let request: Request;
    try {
      request = new Request(
        typeof input === "string" && baseURI && isPathRelative(input)
          ? new URL(input, baseURI)
          : input,
        init,
      );
    } catch (e) {
      // If request cannot be created, fallback to native fetch
      return BaseFetch(input, init);
    }

    try {
      for (const mw of middlewares) {
        const response = await mw(request.clone());
        if (response) {
          return response;
        }
      }
    } catch (err) {
      console.error("ProxyFetch middleware error:", err);
      return BaseFetch(request);
    }

    return BaseFetch(request);
  }) as FetchProxy;

  proxy.use = (middleware: XHRMiddleware) => {
    middlewares.push(middleware);
  };

  proxy.clearMiddlewares = () => {
    middlewares.length = 0;
  };

  return proxy;
}
