import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin({
  experimental: {
    srcPath: "./",
    extract: {
      sourceLocale: "en",
    },
    messages: {
      path: "./messages",
      format: "json",
      locales: ["en"],
    },
  },
});

const basePath = "/office";

const nextConfig: NextConfig = {
  /* config options here */
  output: "export",
  basePath,
  env: {
    NEXT_PUBLIC_BASE_PATH: basePath,
  },
  images: {
    unoptimized: true,
  },
  // x2t files are stored brotli-compressed. Only label them br for browsers that accept br
  // (HTTPS/localhost); over plain HTTP on a LAN IP the browser rejects br responses outright,
  // so it gets the raw bytes and the x2t worker decodes them (utils/editor/x2t.worker.ts).
  async headers() {
    const acceptsBr = [
      { type: "header" as const, key: "accept-encoding", value: ".*br.*" },
    ];
    return [
      {
        source: "/x2t/x2t.wasm",
        has: acceptsBr,
        headers: [
          {
            key: "Content-Encoding",
            value: "br",
          },
        ],
      },
      {
        source: "/x2t-:suffix/:path*",
        has: acceptsBr,
        headers: [
          {
            key: "Content-Encoding",
            value: "br",
          },
          {
            key: "Cache-Control",
            value: "public, max-age=31556952, immutable",
          },
        ],
      },
    ];
  },
};

export default withNextIntl(nextConfig);
