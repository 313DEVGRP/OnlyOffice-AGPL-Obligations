# Building and installing A-RMS Office

A-RMS Office is a static web site. A deployment has two parts, served by one web
server under the same origin:

```
<web root>/office/                  the app: office/out/ after "pnpm build" (about 3,000 files)
<web root>/office/v9.3.0-138/       ONLYOFFICE Docs editor files (about 1.2 GB, not in this repository)
    web-apps/  sdkjs/  fonts/  sdkjs-plugins/  dictionaries/
    document_editor_service_worker.js  themes.json  MANIFEST.md5
    fonts/<pack>/                   optional font packs
```

The editors, the x2t converter (WebAssembly) and the app all run in the
browser. Saving to an A-RMS wiki node ("Save to server") and the signed-in
user's name use A-RMS back-end APIs on the same origin (`/auth-user/me` and the
A-RMS file API); those APIs are not part of this software.

## 1. Requirements

| Tool | Version | Needed for |
|------|---------|------------|
| Node.js | 20.9 or later (tested with 22.23.4) | building the app |
| pnpm | 10 (tested with 10.34.9; lockfile format 9.0) | building the app |
| Docker | any recent version | extracting the editor files from the official image |
| bash, coreutils, curl | — | the scripts in `office/scripts/` |
| Python 3 with `office/scripts/font-pack/requirements.txt` | — | building font packs (optional) |
| A web server | e.g. nginx | serving the site |

Build on Linux or macOS, as the A-RMS build does. On Windows, Next.js 16.1.6
writes some of the static export's prefetch files (`__next.*.txt`) as folders,
and requests for them fail with 404.

## 2. Build the app

```bash
cd office
pnpm install --frozen-lockfile
pnpm build
```

The result is the static site in `office/out/`. Settings:

- **Context root** — the app is built for `/office` (`basePath` in
  `office/next.config.ts`). To serve it under another path, change `basePath`
  and build again.
- **Editor folder** — the app loads the editors from `/office/v9.3.0-138`
  (`APP_ROOT` in `office/utils/editor/utils.ts`). To use another folder, build
  with `NEXT_PUBLIC_APP_ROOT=/v<version>-<build>[-<rev>]`.
- Next.js warns that the `headers()` of `next.config.ts` are not applied to a
  static export. The web server has to send those headers (step 5).

## 3. Prepare the ONLYOFFICE editor files

```bash
bash office/scripts/prepare-editor-assets.sh /srv/office-assets/v9.3.0-138 9.3.0
```

The script builds the first stage of `office/Dockerfile` from the official image
`onlyoffice/documentserver:9.3.0` (which generates `AllFonts.js` and the
converted fonts without starting the server), copies `fonts`, `sdkjs`,
`web-apps`, `sdkjs-plugins` and `dictionaries` out of it, and then:

- copies the official template `web-apps/apps/api/documents/api.js.tpl` to
  `api.js` (a running DocumentServer would write a cache hash into it),
- places `document_editor_service_worker.js` and an empty `themes.json` at the
  folder root, where the editors request them,
- checks that the folder name matches the version and build inside, and writes
  `MANIFEST.md5`.

Notes:

- Do not copy the files out of a running DocumentServer container: its `api.js`
  then points the editors at a hashed path that does not exist here.
- The folder is served as immutable (cached by browsers for a year). Never
  change files in a folder that is already served; prepare a new folder
  (for example `v9.3.0-138-2`) and build the app with the matching
  `NEXT_PUBLIC_APP_ROOT`.
- `bash office/scripts/prepare-editor-assets.sh --fix <folder>` checks and
  repairs a copy that is not served yet.

## 4. Font packs (optional)

Font packs add fonts that the editors' own font list does not have. The app
reads the packs listed in `FONT_PACK_DIRS` (`office/utils/editor/font-pack.ts`,
currently `/fonts/freesentation` and `/fonts/pretendard`); a pack that is not on
the server adds nothing, and the editors work without it.

```bash
pip install -r office/scripts/font-pack/requirements.txt
python office/scripts/font-pack/build_pack.py <font folder> <output folder> <pack name> v9.3.0-138
```

Put the font licence (`LICENSE*` or `OFL*`) in the font folder: the tool copies
it into the pack, and font licences require it to travel with the fonts. Upload
`<output folder>/v9.3.0-138/fonts/<pack name>/` into the editor folder, check it
with the generated `SHA256SUMS`, and upload `pack.json` last. The docstring of
`build_pack.py` explains the details.

## 5. Configure the web server

The web server must:

1. serve `office/out/` at `/office/`, trying `<path>`, `<path>.html` and
   `<path>/index.html`, and answer other paths with a real 404 (no single-page
   fallback);
2. serve the editor folder at `/office/v9.3.0-138/`, best with a long
   `Cache-Control` (`immutable`);
3. send `Content-Encoding: br` for `/office/x2t/x2t.wasm` and the files in
   `/office/x2t-1/` **only when the request's `Accept-Encoding` contains `br`**.
   These files are stored Brotli-compressed; browsers accept `br` only over
   HTTPS or on `localhost`, and in other cases the app's converter worker
   decompresses the raw bytes itself;
4. send `.wasm` files as `application/wasm` and `.js` files as JavaScript.

Example for nginx, with the app in `/srv/www/office` and the editor files in
`/srv/office-assets/v9.3.0-138`:

```nginx
# In the http block: send "br" only to clients that accept it.
map $http_accept_encoding $office_x2t_encoding {
    default "";
    "~*br"  br;
}

server {
    listen 80;
    # ...

    # ONLYOFFICE editor files (step 3)
    location ^~ /office/v9.3.0-138/ {
        alias /srv/office-assets/v9.3.0-138/;
        add_header Cache-Control "public, max-age=31536000, immutable";
    }

    # x2t converter files, stored Brotli-compressed
    location ^~ /office/x2t-1/ {
        root /srv/www;
        types { application/javascript js; application/wasm wasm; }
        add_header Content-Encoding $office_x2t_encoding;
        add_header Vary Accept-Encoding;
        add_header Cache-Control "public, max-age=86400";
    }
    location = /office/x2t/x2t.wasm {
        root /srv/www;
        types { application/wasm wasm; }
        add_header Content-Encoding $office_x2t_encoding;
        add_header Vary Accept-Encoding;
    }

    # The app (static export of Next.js)
    location /office/ {
        root /srv/www;
        try_files $uri $uri.html $uri/index.html =404;
    }
}
```

`office/Dockerfile` and `office/Caddyfile` come from office-website, which
served the app at the site root. They are kept as part of the source but are
not how A-RMS deploys the app.

## 6. Check the deployment

```bash
bash office/scripts/check-editor-assets.sh https://<your host>
```

The script requests the files the editors need first (`api.js` — and checks that
it is the template, `preload.html`, the editor page, the SDK, the font list, the
service worker, `themes.json`, the English dictionary) and exits with 1 if any
of them is missing. Run it after the editor folder is in place and before you
deploy a new app build.

Then open `https://<your host>/office/`, create a document and download it.

## 7. Licence obligations of your deployment

If you run this software for others, or modify it, the AGPL-3.0 applies to you
as well. In particular, your users must be able to get the Corresponding Source
of the version you run, from a link in the app; the legal notices and the
ONLYOFFICE logo must stay. See "What anyone who runs or redistributes this
software must do" in [README.md](README.md) and the terms in
[NOTICE.md](NOTICE.md).
