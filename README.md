# OnlyOffice-AGPL-Obligations

This repository publishes the **Corresponding Source** of **A-RMS Office**, the
web office editor that A-RMS serves under `/office/` (for example
`https://www.a-rms.net/office/`), together with the licence notices, the record
of modifications and the build and installation instructions that the GNU
Affero General Public License v3.0 (AGPL-3.0) asks for.

A-RMS Office is a modified version of
[office-website](https://github.com/baotlake/office-website) (AGPL-3.0). It runs
the ONLYOFFICE Docs editors (AGPL-3.0) and a WebAssembly build of the ONLYOFFICE
document converter (AGPL-3.0) in the browser. Everyone who uses the service, or
receives a copy of it, may get, study, change and run this source under the
AGPL-3.0.

> This project is not affiliated with, sponsored or endorsed by Ascensio System
> SIA. ONLYOFFICE is a trademark of Ascensio System SIA. The name is used here
> only to say which software this repository is about.

## Contents

| Path | What it is |
|------|------------|
| [`office/`](office/) | Complete source of the A-RMS Office web app, including its build files, scripts and bundled static files |
| [`LICENSE`](LICENSE) | GNU Affero General Public License v3.0, full text |
| [`NOTICE.md`](NOTICE.md) | Copyright notices, the additional terms of ONLYOFFICE, and the licences of the third-party parts |
| [`MODIFICATIONS.md`](MODIFICATIONS.md) | What was changed in office-website, and when (AGPL-3.0 section 5(a)) |
| [`INSTALL.md`](INSTALL.md) | How to build the app, prepare the editor files and serve both |
| [`licenses/`](licenses/) | Licence texts of bundled parts that are not under the AGPL-3.0 |

## Version published here

`office/` is identical, file for file, to the `office/` directory of the A-RMS
Frontend-Web repository (`313DEVGRP/Java-Service-Tree-Framework-Frontend-Web`)
at commit `e6d3cda1b74167355afa829cfdb5dd516553f02c` (branch `dev`,
2026-12-09). The last change to `office/` in that repository is commit
`b69ebf41f` of 2026-12-09.

The original work is office-website at commit
`d970460ca9465085618b73a2b47ef1a1dfbdcd0d` (2026-04-25).

## Everything a browser receives, and where its source is

All paths are under the site's `/office/` path.

| Served at | Component | Version | Licence | Corresponding Source |
|-----------|-----------|---------|---------|----------------------|
| `/`, `_next/`, `about`, `editor`, `settings`, `template`, `files/`, … | A-RMS Office app (modified office-website) | this repository | AGPL-3.0 | [`office/`](office/) |
| `x2t-1/` | x2t document converter, WebAssembly build used by the app's converter worker | CryptPad onlyoffice-x2t-wasm `v9.3.0+0` | AGPL-3.0 | [cryptpad/onlyoffice-x2t-wasm](https://github.com/cryptpad/onlyoffice-x2t-wasm) tag `v9.3.0+0` |
| `x2t/` | x2t, older WebAssembly build (still shipped; the current code does not load it) | CryptPad onlyoffice-x2t-wasm `v8.3.0+0` | AGPL-3.0 | same repository, tag `v8.3.0+0` |
| `sdkjs-plugins/v1/` | ONLYOFFICE plugin SDK | as bundled | Apache-2.0 | [`office/public/sdkjs-plugins/v1/`](office/public/sdkjs-plugins/v1/) (readable `plugins.dev.js` included) |
| `sdkjs-plugins/drawio/` | draw.io plugin for ONLYOFFICE (bundles draw.io and jQuery) | 1.0.5 | Apache-2.0, as its files state (draw.io: Apache-2.0, jQuery: MIT) | [`office/public/sdkjs-plugins/drawio/`](office/public/sdkjs-plugins/drawio/); see [NOTICE.md](NOTICE.md#6-drawio-plugin-for-onlyoffice--officepublicsdkjs-pluginsdrawio) for its upstream |
| `v9.3.0-138/web-apps/`, `v9.3.0-138/sdkjs/` | ONLYOFFICE Docs editors, **unmodified** | 9.3.0 build 138 | AGPL-3.0 with additional terms ([NOTICE.md](NOTICE.md#3-onlyoffice-docs)) | ONLYOFFICE repositories at tag `v9.3.0.138` (table below) |
| `v9.3.0-138/fonts/` | Fonts converted for the editor, with their index `sdkjs/common/AllFonts.js` | 9.3.0 build 138 | each font's own licence | [ONLYOFFICE/core-fonts](https://github.com/ONLYOFFICE/core-fonts) and [ONLYOFFICE/core](https://github.com/ONLYOFFICE/core) at tag `v9.3.0.138` |
| `v9.3.0-138/dictionaries/` | Spell-check dictionaries | 9.3.0 build 138 | each dictionary's own licence | [ONLYOFFICE/dictionaries](https://github.com/ONLYOFFICE/dictionaries) at tag `v9.3.0.138` |
| `v9.3.0-138/sdkjs-plugins/` | Default plugins of ONLYOFFICE Docs | as shipped in `onlyoffice/documentserver:9.3.0` | each plugin's own licence, stated in its files | [ONLYOFFICE/onlyoffice.github.io](https://github.com/ONLYOFFICE/onlyoffice.github.io) |
| `v9.3.0-138/fonts/<pack>/` | Optional font packs added to the editor's font list | — | the fonts' own licences | fonts from their authors; packs are built with [`office/scripts/font-pack/`](office/scripts/font-pack/) |

The `v9.3.0-138/` folder is taken unchanged from the official Docker image
`onlyoffice/documentserver:9.3.0` by
[`office/scripts/prepare-editor-assets.sh`](office/scripts/prepare-editor-assets.sh).
The script only copies the official `api.js.tpl` template to `api.js`, places
`document_editor_service_worker.js` (from `sdkjs`) and an empty theme list
`themes.json` at the folder root, and writes a checksum list `MANIFEST.md5`.
`AllFonts.js` and the converted fonts are generated inside the image by its own
`documentserver-generate-allfonts.sh`.

### ONLYOFFICE source at tag `v9.3.0.138`

| Repository | Commit |
|------------|--------|
| [ONLYOFFICE/web-apps](https://github.com/ONLYOFFICE/web-apps/tree/v9.3.0.138) | `1dbf9a562e9c8ce366f1b637788d2b5490cee517` |
| [ONLYOFFICE/sdkjs](https://github.com/ONLYOFFICE/sdkjs/tree/v9.3.0.138) | `a26f86d3d224368ea02aee35c6005d92aba8db6d` |
| [ONLYOFFICE/sdkjs-forms](https://github.com/ONLYOFFICE/sdkjs-forms/tree/v9.3.0.138) | `7178e3065c33d6760e73aa4dc5387b13b5c0f210` |
| [ONLYOFFICE/core](https://github.com/ONLYOFFICE/core/tree/v9.3.0.138) | `e5c1dc4bc37cbc664991f601c4f226b99930fcb4` |
| [ONLYOFFICE/core-fonts](https://github.com/ONLYOFFICE/core-fonts/tree/v9.3.0.138) | `7030c6681fb5bbed560675cb42422f91df15d5c9` |
| [ONLYOFFICE/dictionaries](https://github.com/ONLYOFFICE/dictionaries/tree/v9.3.0.138) | `d3223bbb777883db66ac3cd249f71c6ebdc992c7` |
| [ONLYOFFICE/build_tools](https://github.com/ONLYOFFICE/build_tools/tree/v9.3.0.138) | `849d78fea08ff3bf1329e7a7f31def02f30d0918` |

### x2t WebAssembly builds

| Served file | SHA-256 of the served file | Same bytes as |
|-------------|----------------------------|---------------|
| `x2t-1/x2t.wasm` | `8dfeb638225fff59547eaca1ae6d24e0123aa90a2688c73d246e2ba1127d689e` | `x2t.wasm.br` in `x2t.zip` of release [`v9.3.0+0`](https://github.com/cryptpad/onlyoffice-x2t-wasm/releases/tag/v9.3.0%2B0) (commit `96886ff143e05471144c4426fb304b4d794370d2`) |
| `x2t-1/x2t.js` | `f0316d5276145a48b5e608f996dcde9f2030f5858c03957a9d457acec651fc76` | `x2t.js.br` of the same release |
| `x2t/x2t.wasm` | `b15914a9cad355734503417a3b1e313971de73760ec34f5e698104250cbd023a` | `x2t.wasm.br` in `x2t.zip` of release [`v8.3.0+0`](https://github.com/cryptpad/onlyoffice-x2t-wasm/releases/tag/v8.3.0%2B0) (commit `79bb259bb97519be1c350bf8674aaed53335bf4f`) |
| `x2t/x2t.js.br` | `9710cc63098b20529d65f26ccfd6fc3b3c36c808220fb47728fcc70287d0daa9` | `x2t.js.br` of the same release |
| `x2t/x2t.js` | `45cb1fe4a415b4e40e1cbb8a0c3f8fba054d87520b8febb8a4827b0bfcdc8f29` | readable Emscripten loader as shipped by office-website (it is its own source) |

The files are stored Brotli-compressed. The onlyoffice-x2t-wasm repository holds
a modified copy of [ONLYOFFICE/core](https://github.com/ONLYOFFICE/core) and the
scripts that compile it to WebAssembly.

### Getting all of the source

```bash
git clone https://github.com/313DEVGRP/OnlyOffice-AGPL-Obligations.git

for r in web-apps sdkjs sdkjs-forms core core-fonts dictionaries build_tools; do
  git clone --depth 1 --branch v9.3.0.138 "https://github.com/ONLYOFFICE/$r.git"
done

git clone https://github.com/cryptpad/onlyoffice-x2t-wasm.git
git -C onlyoffice-x2t-wasm checkout 'v9.3.0+0'   # x2t-1/; use 'v8.3.0+0' for x2t/

git clone https://github.com/ONLYOFFICE/onlyoffice.github.io.git   # plugins
```

If any of these sources stops being available from the places above, open an
issue in this repository and we will provide it.

## Building and installing

See [INSTALL.md](INSTALL.md). In short:

```bash
cd office
pnpm install --frozen-lockfile
pnpm build                     # static site in office/out/, served at /office/
bash scripts/prepare-editor-assets.sh <assets>/v9.3.0-138 9.3.0   # needs Docker
```

and a web server that serves `office/out/` at `/office/` and the editor files at
`/office/v9.3.0-138/`.

## Licence

The A-RMS Office app is licensed under the **GNU Affero General Public License,
version 3** ([LICENSE](LICENSE)), as is office-website, the work it is based on.
Parts with other licences, and the additional terms that ONLYOFFICE attaches to
its code, are listed in [NOTICE.md](NOTICE.md).

This program is distributed WITHOUT ANY WARRANTY; without even the implied
warranty of MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the GNU
Affero General Public License for more details.

## What anyone who runs or redistributes this software must do

These are the conditions of the AGPL-3.0 and of the bundled licences, as they
apply to this software. They bind us for our own deployment, and anyone else
who deploys or redistributes it.

1. **Offer the source to the users of the service** (AGPL-3.0 sections 6 and
   13). The running app must show its users a link to the Corresponding Source
   of the exact version they are using; for A-RMS this is this repository, at
   the commit or tag of the deployed version. Keep the source of every version
   available for as long as that version is served.
2. **Show the Appropriate Legal Notices** (section 5(d)). The app's interface
   must show a copyright notice, that there is no warranty, that the work may be
   conveyed under the AGPL-3.0, and how to view the licence. The About dialog
   of the ONLYOFFICE editors must stay reachable.
3. **Keep the notices of others** (sections 4, 5 and 7). Do not remove copyright
   notices, licence notices or the additional terms of ONLYOFFICE
   ([NOTICE.md](NOTICE.md)): retain the original ONLYOFFICE logo when
   distributing the editors (section 7(b)), and do not use the ONLYOFFICE
   trademarks beyond naming the software (section 7(e)).
4. **Mark your changes** (section 5(a)). Record what you changed and when, as
   [MODIFICATIONS.md](MODIFICATIONS.md) does.
5. **License the whole work under the AGPL-3.0** (section 5(c)), and keep the
   licence texts of the non-AGPL parts with them (Apache-2.0, MIT, SIL OFL 1.1;
   see [NOTICE.md](NOTICE.md)).

## Keeping this repository in step with the deployment

The source published here must be the source of what is served. After a new
version of `office/` is deployed from the Frontend-Web repository:

```bash
# in this repository; FW = path of the Frontend-Web clone, C = the deployed commit
git rm -r -q office
git -C "$FW" archive "$C" office | tar -x
git add office
```

Then add the change to [MODIFICATIONS.md](MODIFICATIONS.md), update the commit
under "Version published here", commit, and tag the commit with the deployment
date (for example `deploy-2026-12-09`). If the editor files change (a new
`v<version>-<build>` folder), update the ONLYOFFICE tables above; if the x2t
files change, update the x2t table.

## Questions and source requests

Open an issue in this repository.

---

## 한국어 요약

- 이 저장소는 A-RMS 가 `/office/` 에서 서비스하는 웹 오피스(A-RMS Office)의
  **대응 소스(Corresponding Source)** 와 AGPL-3.0 이 요구하는 고지 · 변경 기록 ·
  설치 방법을 공개합니다.
- A-RMS Office 는 [office-website](https://github.com/baotlake/office-website)
  (AGPL-3.0)를 고친 것이며, ONLYOFFICE Docs 편집기(AGPL-3.0)와 x2t 변환기의
  WebAssembly 빌드(AGPL-3.0)를 브라우저에서 실행합니다.
- 앱 소스는 `office/`, 라이선스 전문은 `LICENSE`, 저작권 · 추가 조건 · 제3자
  라이선스는 `NOTICE.md`, 변경 내역(날짜 포함)은 `MODIFICATIONS.md`, 빌드 ·
  설치는 `INSTALL.md` 에 있습니다.
- 편집기 파일(`/office/v9.3.0-138/`)은 공식 이미지 `onlyoffice/documentserver:9.3.0`
  의 파일을 고치지 않고 그대로 씁니다. 그 소스는 위 표의 ONLYOFFICE 저장소
  `v9.3.0.138` 태그에 있습니다.
- 서비스 화면에서 이 저장소(서비스 중인 판의 커밋 또는 태그)로 가는 링크를
  사용자에게 보여 주어야 하고, ONLYOFFICE 로고 · 저작권 · 보증 없음 고지를
  지워서는 안 됩니다. 배포할 때마다 이 저장소를 같은 판으로 맞춥니다.
