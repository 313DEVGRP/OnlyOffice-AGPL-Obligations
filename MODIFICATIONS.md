# Modifications

A-RMS Office is a **modified version** of office-website. This file is the
notice that section 5(a) of the GNU Affero General Public License v3.0 asks
for: it states that the work was modified, by whom and when, and what was
changed.

| | |
|---|---|
| Original work | office-website — <https://github.com/baotlake/office-website>, commit `d970460ca9465085618b73a2b47ef1a1dfbdcd0d` (2026-04-25, "fix: about page") |
| Modified by | 313DEVGRP |
| Modified between | 2026-11-04 and 2026-12-09 |
| This version | `office/` = `office/` of the A-RMS Frontend-Web repository at commit `0064450437eefa4e022beef6900d8f83a891e876` (2026-12-09) |

To see every line that changed, compare `office/` with the original commit:

```bash
git clone https://github.com/baotlake/office-website.git
git -C office-website checkout d970460ca9465085618b73a2b47ef1a1dfbdcd0d
git diff --no-index office-website office      # run next to this repository's office/
```

The commit references below are commits of the Frontend-Web repository.

## Changes by date

| Date | Change | Commits |
|------|--------|---------|
| 2026-11-04 | Imported office-website at the original commit above. | `2ab520c3c` |
| 2026-11-04 | Served under the context root `/office`: Next.js `basePath`, and the `/office` prefix on logo, template, x2t and editor-file URLs. | `62b371fd8`, `df850eaec` |
| 2026-11-04 | Editor request proxy resolves the editor frame's relative requests against the editor's base URL; the missing sprite `formats@2.5x.svg` is answered with an empty SVG; external links fixed for `/office`. | `62b371fd8`, `d7622fc7f`, `68c298580` |
| 2026-11-04 | Editor header: office-website's own logo images removed; the editor was configured with `customization.logo.visible: false` (undone on 2026-12-09, see below). | `ea5c51bf6` |
| 2026-11-04 | "Import" item in the editor's File menu opens a local file in the editor. | `15cc37dad` |
| 2026-11-05 | Product name and page texts changed to "A-RMS Office"; build output (`_next`) excluded from type checking; pnpm build-script allow list. | `00186d5d8`, `a48b542cc`, `7c05a65a8` |
| 2026-11-07 | New blank documents use Arial as their default font. | `02a029fd6` |
| 2026-11-09 – 11-11 | draw.io plugin bundled in `public/sdkjs-plugins/` (works without internet access); plugins are loaded from there instead of office-website's plugin CDN, and the plugin list is reduced to draw.io. | `6ea68202b`, `83e2e059c`, `26d8c55c3` |
| 2026-11-27 | `?loaduri=<same-origin URL>` opens that file in the editor. | `a38d638db`, `0d7d3e371` |
| 2026-11-27 | Google Analytics removed. | `db3f5312d` |
| 2026-11-27 | Editors loaded from self-hosted, unmodified ONLYOFFICE Docs 9.3.0-138 files (`/office/v9.3.0-138/`) instead of office-website's CDN; office-website's copies under `public/v9.3.0.24-1/` removed; `api.js` URL revision `?v=2`. | `03c517f48`, `7d0aee1c0` |
| 2026-11-27 | PDFs open without the PDF-form check request (`document.isForm: false`); scripts `prepare-editor-assets.sh` and `check-editor-assets.sh` added. | `5bf8e125b` |
| 2026-11-27 | npm dependency `@ziziyi/utils` replaced by `i18n/locale.ts`; README rewritten. | `dd2689e39`, `030ff15c0` |
| 2026-11-29 | Phones and tablets get the mobile editors (`getEditorType`). | `d9a1d7675` |
| 2026-11-30 – 12-01 | "Save to server" label on the save button; File > Import labelled "불러오기"; Share button and save button styles; the save button and File > Save are hidden when the user is not signed in to A-RMS; fix: the editor loaded twice with `?loaduri=`. | `c9e349760`, `2477643d9`, `5d5030ed0`, `ca6e7558d`, `7436d8951` |
| 2026-12-04 | "Share" next to the user badge; "Version check" button. | `18350350a` |
| 2026-12-05 | "Save to server" saves the open document to its A-RMS wiki node through the A-RMS file API, also after Import; "Save to server", "Share" and "Version check" moved into the tab bar right of "Plugins"; Ctrl+S saves to the server; the result is reported to the parent page. | `e30c1f65d`, `4b5b08994`, `af69cb012` |
| 2026-12-06 | Unsaved-edits marker on "Save to server"; header spacing; "Me" avatar hidden; "Share" removed from the tab bar. | `6239a2c56`, `9f3bacdc6`, `b87bf27a5` |
| 2026-12-07 | Font packs (`utils/editor/font-pack.ts`, `scripts/font-pack/`), first pack Freesentation; documents naming only the family "Freesentation" use "Freesentation 4 Regular". | `8f12eeba6`, `dff5716d3` |
| 2026-12-07 | Phones and tablets open documents in view mode. | `178359b92` |
| 2026-12-08 | Pretendard font pack; font-pack tool update. | `78276e2ba`, `30f728830` |
| 2026-12-09 | "Save to server" for PDFs: the editor's PDF changes are applied to the original PDF with x2t; x2t worker build updated from CryptPad onlyoffice-x2t-wasm `v8.3.0+0` to `v9.3.0+0` (`public/x2t-1/`). | `0872d444a`, `3130c7ceb`, `b24c41c23` |
| 2026-12-09 | Comment author is the signed-in A-RMS user; fix for the author of xlsx cell comments. | `b69ebf41f` |
| 2026-12-09 | About page: "View on GitHub" links to this repository, the Corresponding Source of the modified version, instead of office-website. | `1fbb27049` |
| 2026-12-09 | About page: a "License" section with the Appropriate Legal Notices (copyright, free software under the AGPL-3.0, no warranty) and links to the licence text (`public/LICENSE.txt`, served as `/office/LICENSE.txt`), to this repository and to [NOTICE.md](NOTICE.md); English texts with Korean translations. | `f0ea9c226` |
| 2026-12-09 | Editor: the ONLYOFFICE logo is shown again. The `customization.logo` setting of 2026-11-04 is removed, and the mock licence sent to the editors reports `customization: false`, as the ONLYOFFICE Community Edition server does, so the editors do not hide or replace the logo (ONLYOFFICE additional terms, section 7(b)). | `006445043` |

Changes that were made and later reverted are not listed.

## Changed files

Compared with the original commit, 94 files were modified, 2,895 added and 73
deleted. Grouped entries:

- `messages/*.json` — 52 locale files modified (texts)
- `public/sdkjs-plugins/drawio/` — 2,866 files added (the draw.io plugin, see [NOTICE.md](NOTICE.md#6-drawio-plugin-for-onlyoffice--officepublicsdkjs-pluginsdrawio))
- `public/v9.3.0.24-1/` — 71 files deleted (office-website's copies of ONLYOFFICE editor pages; the editors are now served from `/office/v9.3.0-138/`)

All other files (A = added, M = modified, D = deleted):

| | File |
|---|------|
| M | `.gitattributes` |
| M | `.gitignore` |
| M | `README.md` |
| M | `README.zh-CN.md` |
| M | `app/(main)/about/page.tsx` |
| M | `app/(main)/opengraph-image.tsx` |
| M | `app/(main)/page.tsx` |
| M | `app/(main)/settings/page.tsx` |
| M | `app/(main)/template/opengraph-image.tsx` |
| M | `app/(main)/template/page.tsx` |
| M | `app/editor/layout.tsx` |
| M | `app/editor/page.tsx` |
| M | `app/layout.tsx` |
| M | `app/robots.ts` |
| M | `app/sitemap.ts` |
| M | `components/i18n-provider.tsx` |
| M | `components/image/og-image.tsx` |
| M | `components/install-extension-dialog.tsx` |
| M | `components/main/about-view.tsx` |
| M | `components/main/header.tsx` |
| M | `components/main/open-view.tsx` |
| M | `components/main/settings-view.tsx` |
| M | `components/main/template-view.tsx` |
| M | `i18n/config.ts` |
| A | `i18n/locale.ts` |
| M | `i18n/request.ts` |
| M | `messages/am.json` |
| M | `messages/ar.json` |
| M | `messages/bg.json` |
| M | `messages/bn.json` |
| M | `messages/ca.json` |
| M | `messages/cs.json` |
| M | `messages/da.json` |
| M | `messages/de.json` |
| M | `messages/el.json` |
| M | `messages/en.json` |
| M | `messages/es-419.json` |
| M | `messages/es.json` |
| M | `messages/et.json` |
| M | `messages/fa.json` |
| M | `messages/fi.json` |
| M | `messages/fil.json` |
| M | `messages/fr.json` |
| M | `messages/gu.json` |
| M | `messages/he.json` |
| M | `messages/hi.json` |
| M | `messages/hr.json` |
| M | `messages/hu.json` |
| M | `messages/id.json` |
| M | `messages/it.json` |
| M | `messages/ja.json` |
| M | `messages/kn.json` |
| M | `messages/ko.json` |
| M | `messages/lt.json` |
| M | `messages/lv.json` |
| M | `messages/ml.json` |
| M | `messages/mr.json` |
| M | `messages/ms.json` |
| M | `messages/nl.json` |
| M | `messages/no.json` |
| M | `messages/pl.json` |
| M | `messages/pt-BR.json` |
| M | `messages/pt-PT.json` |
| M | `messages/ro.json` |
| M | `messages/ru.json` |
| M | `messages/sk.json` |
| M | `messages/sl.json` |
| M | `messages/sr.json` |
| M | `messages/sv.json` |
| M | `messages/sw.json` |
| M | `messages/ta.json` |
| M | `messages/te.json` |
| M | `messages/th.json` |
| M | `messages/tr.json` |
| M | `messages/uk.json` |
| M | `messages/vi.json` |
| M | `messages/zh-CN.json` |
| M | `messages/zh-TW.json` |
| M | `next.config.ts` |
| M | `package.json` |
| M | `pnpm-lock.yaml` |
| A | `pnpm-workspace.yaml` |
| A | `public/LICENSE.txt` |
| D | `public/logo-name_black.svg` |
| D | `public/logo-name_white.svg` |
| A | `public/sdkjs-plugins/v1/plugins-ui.js` |
| A | `public/sdkjs-plugins/v1/plugins.css` |
| A | `public/sdkjs-plugins/v1/plugins.dev.js` |
| A | `public/sdkjs-plugins/v1/plugins.dev.min.js` |
| A | `public/sdkjs-plugins/v1/plugins.js` |
| M | `public/x2t-1/x2t.js` |
| M | `public/x2t-1/x2t.wasm` |
| A | `scripts/check-editor-assets.sh` |
| A | `scripts/font-pack/.gitignore` |
| A | `scripts/font-pack/build_pack.py` |
| A | `scripts/font-pack/fontpack.py` |
| A | `scripts/font-pack/fonttiles.py` |
| A | `scripts/font-pack/requirements.txt` |
| A | `scripts/prepare-editor-assets.sh` |
| M | `store/index.ts` |
| M | `tsconfig.json` |
| M | `types/global.d.ts` |
| M | `utils/editor/empty.ts` |
| A | `utils/editor/export-capture.test.mjs` |
| A | `utils/editor/export-capture.ts` |
| M | `utils/editor/fetch.ts` |
| A | `utils/editor/font-pack.test.mjs` |
| A | `utils/editor/font-pack.ts` |
| A | `utils/editor/loaduri.test.mjs` |
| A | `utils/editor/loaduri.ts` |
| A | `utils/editor/me.test.mjs` |
| A | `utils/editor/me.ts` |
| A | `utils/editor/node-save.test.mjs` |
| A | `utils/editor/node-save.ts` |
| M | `utils/editor/plugins.ts` |
| A | `utils/editor/save-ui.test.mjs` |
| A | `utils/editor/save-ui.ts` |
| M | `utils/editor/server.ts` |
| M | `utils/editor/types.ts` |
| M | `utils/editor/utils.ts` |
| M | `utils/editor/x2t.main.ts` |
| M | `utils/editor/x2t.ts` |
| M | `utils/editor/x2t.worker.ts` |
| A | `utils/editor/xlsx-persons.test.mjs` |
| A | `utils/editor/xlsx-persons.ts` |
