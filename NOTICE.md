# NOTICE

Copyright notices, licence terms and attributions for the software in this
repository and for the software that A-RMS Office sends to the browser.

## 1. A-RMS Office

```
A-RMS Office — web office editor
Copyright (C) 2026 313DEVGRP

Based on office-website
Copyright (C) the office-website authors <https://github.com/baotlake/office-website>

This program is free software: you can redistribute it and/or modify it
under the terms of the GNU Affero General Public License version 3 as
published by the Free Software Foundation.

This program is distributed in the hope that it will be useful, but
WITHOUT ANY WARRANTY; without even the implied warranty of MERCHANTABILITY
or FITNESS FOR A PARTICULAR PURPOSE. See the GNU Affero General Public
License for more details.

You should have received a copy of the GNU Affero General Public License
along with this program. If not, see <https://www.gnu.org/licenses/>.
```

Full licence text: [`LICENSE`](LICENSE) (also [`office/LICENSE.txt`](office/LICENSE.txt)).
What was changed, and when: [`MODIFICATIONS.md`](MODIFICATIONS.md).

## 2. office-website (the original work)

- Source: <https://github.com/baotlake/office-website>, commit
  `d970460ca9465085618b73a2b47ef1a1dfbdcd0d` (2026-04-25)
- Licence: GNU Affero General Public License v3.0
- office-website credits these projects: ONLYOFFICE Web Apps, ONLYOFFICE
  SDKJS, CryptPad onlyoffice-x2t-wasm and CryptPad office-converters.

## 3. ONLYOFFICE Docs

Used from ONLYOFFICE Docs 9.3.0 (build 138), without modification:

- `web-apps`, `sdkjs`, `sdkjs-forms` — the document, spreadsheet, presentation
  and PDF editors (served under `/office/v9.3.0-138/`)
- `core` — the font tools that produced `fonts/` and `sdkjs/common/AllFonts.js`
  inside the official image (the x2t WebAssembly builds of section 4 contain
  their own modified copy of `core`)
- `core-fonts`, `dictionaries` — fonts and spell-check dictionaries; each font
  and each dictionary keeps its own licence, given in those repositories

Sources: <https://github.com/ONLYOFFICE>, tag `v9.3.0.138` (commits are listed
in [README.md](README.md#onlyoffice-source-at-tag-v930138)).

The ONLYOFFICE source files carry the following notice (as in
`sdkjs/word/api.js` at tag `v9.3.0.138`). Its additional terms under section 7
of the AGPL-3.0 apply to these components wherever they are distributed:

```
(c) Copyright Ascensio System SIA 2010-2024

This program is a free software product. You can redistribute it and/or
modify it under the terms of the GNU Affero General Public License (AGPL)
version 3 as published by the Free Software Foundation. In accordance with
Section 7(a) of the GNU AGPL its Section 15 shall be amended to the effect
that Ascensio System SIA expressly excludes the warranty of non-infringement
of any third-party rights.

This program is distributed WITHOUT ANY WARRANTY; without even the implied
warranty of MERCHANTABILITY or FITNESS FOR A PARTICULAR  PURPOSE. For
details, see the GNU AGPL at: http://www.gnu.org/licenses/agpl-3.0.html

You can contact Ascensio System SIA at 20A-6 Ernesta Birznieka-Upish
street, Riga, Latvia, EU, LV-1050.

The  interactive user interfaces in modified source and object code versions
of the Program must display Appropriate Legal Notices, as required under
Section 5 of the GNU AGPL version 3.

Pursuant to Section 7(b) of the License you must retain the original Product
logo when distributing the program. Pursuant to Section 7(e) we decline to
grant you any rights under trademark law for use of our trademarks.

All the Product's GUI elements, including illustrations and icon sets, as
well as technical writing content are licensed under the terms of the
Creative Commons Attribution-ShareAlike 4.0 International. See the License
terms at http://creativecommons.org/licenses/by-sa/4.0/legalcode
```

ONLYOFFICE is a trademark of Ascensio System SIA. A-RMS Office is not an
ONLYOFFICE product and is not endorsed by Ascensio System SIA.

## 4. x2t WebAssembly builds (CryptPad onlyoffice-x2t-wasm)

`office/public/x2t-1/` (release `v9.3.0+0`) and `office/public/x2t/` (release
`v8.3.0+0`) are the release files of
<https://github.com/cryptpad/onlyoffice-x2t-wasm>, unchanged. That repository
holds a modified copy of ONLYOFFICE `core` and the scripts that compile its x2t
converter to WebAssembly.

- Licence: GNU Affero General Public License v3.0, with the ONLYOFFICE terms
  of section 3 for the ONLYOFFICE code
- Copyright: Ascensio System SIA (ONLYOFFICE core); the CryptPad project (its
  changes and build scripts)

## 5. ONLYOFFICE plugin SDK — `office/public/sdkjs-plugins/v1/`

```
(c) Copyright Ascensio System SIA 2021
Licensed under the Apache License, Version 2.0
```

Licence text: [`licenses/Apache-2.0.txt`](licenses/Apache-2.0.txt).

## 6. draw.io plugin for ONLYOFFICE — `office/public/sdkjs-plugins/drawio/`

- The plugin (version 1.0.5): (c) Copyright Ascensio System SIA 2020, licensed
  under the Apache License, Version 2.0, as the notices in its files state. The
  same plugin is published in <https://github.com/ONLYOFFICE/plugin-drawio>
  (Apache-2.0, archived) and in <https://github.com/ONLYOFFICE/onlyoffice.github.io>
  (`sdkjs-plugins/content/drawio`), where its files carry the AGPL-3.0 notice
  of section 3 and its configuration is the same as this copy's at commit
  `084382a31978` (2025-05-05). Under either licence, the complete source of
  this copy is the folder itself.
- It bundles **draw.io** by JGraph Ltd (Apache License 2.0,
  [`licenses/drawio.license`](office/public/sdkjs-plugins/drawio/licenses/drawio.license))
  and **jQuery** (MIT License,
  [`licenses/jQuery.license`](office/public/sdkjs-plugins/drawio/licenses/jQuery.license)),
  as listed in [`3rd-Party.txt`](office/public/sdkjs-plugins/drawio/3rd-Party.txt).
- Difference from the onlyoffice.github.io copy: `index.html` loads the plugin
  SDK from the bundled `../v1/` folder instead of
  `https://onlyoffice.github.io/sdkjs-plugins/v1/`, so the plugin works without
  internet access.

## 7. Code from @ziziyi/utils — `office/i18n/locale.ts`

`office/i18n/locale.ts` reproduces the i18n module of the npm package
`@ziziyi/utils` 1.0.2 by HuanYang (<https://github.com/baotlake>), MIT License.
Licence text: [`licenses/MIT-ziziyi-utils.txt`](licenses/MIT-ziziyi-utils.txt).

## 8. Fonts in `office/assets/`

These fonts are used only at build time, to draw the Open Graph preview images.

| Files | Font | Copyright | Licence |
|-------|------|-----------|---------|
| `Inter_24pt-*.ttf` (18 files) | Inter 4.001 | Copyright (c) 2016 The Inter Project Authors (<https://github.com/rsms/inter>) | SIL Open Font License 1.1 — [`licenses/OFL-1.1-Inter.txt`](licenses/OFL-1.1-Inter.txt) |
| `SmileySans-Oblique.ttf` | Smiley Sans Oblique 2.0.1 | Copyright (c) 2022–2024 atelierAnchor; Reserved Font Names "Smiley" and "得意黑" | SIL Open Font License 1.1 — [`licenses/OFL-1.1-SmileySans.txt`](licenses/OFL-1.1-SmileySans.txt) |

## 9. Font packs (not in this repository)

The app can add font packs served from `/office/v9.3.0-138/fonts/<pack>/`
(`office/utils/editor/font-pack.ts`). The packs hold font files from their
authors and are built with `office/scripts/font-pack/`, which copies the font
folder's licence file (`LICENSE*`, `OFL*`) into the pack. Each font keeps its
own licence.

## 10. npm packages bundled into the build

The JavaScript that `pnpm build` produces includes these runtime dependencies
(versions from `office/pnpm-lock.yaml`):

| Licence | Packages |
|---------|----------|
| MIT | `@bprogress/next`, `@radix-ui/react-popover`, `@radix-ui/react-select`, `@radix-ui/react-tooltip`, `@uppy/core`, `@uppy/dashboard`, `@uppy/drag-drop`, `@uppy/dropbox`, `@uppy/google-drive`, `@uppy/onedrive`, `@uppy/react`, `brotli`, `clsx`, `eventemitter3`, `fflate`, `mitt`, `next`, `next-intl`, `next-themes`, `react`, `react-dom`, `sonner`, `tailwind-merge`, `zustand` |
| ISC | `idb`, `lucide-react` |

Their own dependencies are under the MIT, ISC, Apache-2.0, BSD-3-Clause and
0BSD licences. The only other licences among the production dependencies
belong to build-time parts that are not copied into the output (the
platform binaries of `sharp` and `@swc/core`, and the `caniuse-lite` data,
CC-BY-4.0). The full list comes from:

```bash
cd office && pnpm install --frozen-lockfile && pnpm licenses list --prod
```

## 11. Document templates — `office/public/files/`

The sample documents and their preview images are carried over unchanged from
office-website.
