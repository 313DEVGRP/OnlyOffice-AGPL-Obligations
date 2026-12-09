"""Build a font pack for the self-hosted ONLYOFFICE editor from font files (.woff2 / .ttf).

A font pack adds fonts the editor's own catalog does not have (utils/editor/font-pack.ts appends
them when the editor starts). It is one new folder on the asset server:

  <out>/<app root>/fonts/<pack>/<font file> ...            web font files, one per font
  <out>/<app root>/fonts/<pack>/fonts_thumbnail*.png.bin   name tiles for the font list (10 files)
  <out>/<app root>/fonts/<pack>/pack.json                  the list the app reads
  <out>/<app root>/fonts/<pack>/LICENSE.txt ...            the fonts' licence text, when <font dir> has one
  <out>/SHA256SUMS                                         to check the upload

Usage (offline tool, not part of the build):
  pip install -r requirements.txt
  python build_pack.py <font dir> <out dir> <pack> [app root, default v9.3.0-138]

<out>/<app root>/ mirrors the asset folder (office-assets/<app root>/). Upload the pack folder as a
new folder, pack.json last: the app adds the fonts as soon as it can read pack.json. Assets are
served as immutable, so a pack that is on the server is never changed: build a changed pack under
another name and point its entry of FONT_PACK_DIRS (utils/editor/font-pack.ts) at it.

Font files are grouped by family name (name ID 1), one row of the font list per family, in the
order of the names. A family is a regular file ("Freesentation 4 Regular", whose weights are
separate families) and, when the folder has one, the bold file of the same family ("Pretendard":
Pretendard-Regular + Pretendard-Bold). Italic faces are not handled. Variable fonts are skipped:
the editor cannot pick a weight of one. A licence file of the font folder (LICENSE*, OFL*) is
copied into the pack as it is: a font licence usually asks to be kept with every copy of the font.

<font dir>/names.json, when there is one, adds what the font files do not say: {"<font file>":
{"file": "<file name on the server>", "names": [other family names], "weight": <weight class>}}, an
entry for every font file. It is for web fonts whose files were renamed ("NanumSquareOTFEB00" is
NanumSquare ExtraBold): the names documents use go to the other names, and the first of them is
what the font list shows when the interface language is zh / ja / ko. The family name itself
cannot be given: the editor draws text with the font it finds by the family name inside the font
file (sdkjs common/libfont/textshaper.js FlushWord), so a row under any other name is drawn with
another font's outlines. The font files themselves stay as they are.
"""
import base64
import hashlib
import io
import json
import os
import re
import shutil
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import fontpack
import fonttiles
from fontTools.ttLib import TTFont

# Where the official image keeps its fonts: the record carries a path, the editor keeps its file name
SERVER_FONT_DIR = '/var/www/onlyoffice/documentserver/core-fonts'
# A font file id is "<pack>/<file name>". The app (parseFontPack) takes these characters only
FILE_NAME = re.compile(r'[A-Za-z0-9-]+')
# The licence text of the fonts, kept with them
LICENCE_NAME = re.compile(r'(LICEN[SC]E|OFL)[A-Za-z0-9._-]*', re.I)
# Other names, server file name and weight of the pack's fonts (module docstring)
NAMES_FILE = 'names.json'
NAMES_KEYS = {'file', 'names', 'weight'}


def to_ttf(path) -> bytes:
    """The font as a plain TrueType file (woff2 is only another container for the same tables)."""
    font = TTFont(path, recalcTimestamp=False, recalcBBoxes=False)
    font.flavor = None
    out = io.BytesIO()
    font.save(out)
    return out.getvalue()


def is_east_asian(text):
    return any(0x1100 <= ord(c) <= 0x11FF or 0x2E80 <= ord(c) <= 0x9FFF or 0xAC00 <= ord(c) <= 0xD7AF or 0xF900 <= ord(c) <= 0xFAFF for c in text)


def build(font_dir, out_dir, pack, app_root='v9.3.0-138'):
    if not FILE_NAME.fullmatch(pack):
        sys.exit('the pack name can have letters, digits and "-" only')
    pack_dir = os.path.join(out_dir, app_root, 'fonts', pack)
    os.makedirs(pack_dir)  # a pack is always a new folder
    families = {}  # family name -> {'regular': face, 'bold': face}
    given_names = None
    if os.path.exists(os.path.join(font_dir, NAMES_FILE)):
        with io.open(os.path.join(font_dir, NAMES_FILE), encoding='utf-8') as f:
            given_names = json.load(f)
    for name in sorted(os.listdir(font_dir)):
        if LICENCE_NAME.fullmatch(name):
            shutil.copyfile(os.path.join(font_dir, name), os.path.join(pack_dir, name))
            print('copied (licence):', name)
            continue
        if not name.lower().endswith(('.woff2', '.ttf')):
            continue
        ttf = to_ttf(os.path.join(font_dir, name))
        font = TTFont(io.BytesIO(ttf), lazy=True)
        if 'fvar' in font:
            print('skipped (variable font):', name)
            continue
        if 'glyf' not in font:
            sys.exit('%s: not a TrueType-outline font' % name)
        given = None
        if given_names is not None:
            given = given_names.pop(name, None)
            if given is None or set(given) != NAMES_KEYS:
                sys.exit('%s: %s needs an entry with %s' % (name, NAMES_FILE, ', '.join(sorted(NAMES_KEYS))))
        file_name = given['file'] if given else (font['name'].getDebugName(6) or os.path.splitext(name)[0])  # PostScript name
        if not FILE_NAME.fullmatch(file_name):
            sys.exit('%s: the app accepts letters, digits and "-" in a font file name, not %r' % (name, file_name))
        record = fontpack.font_record(font, '%s/%s/%s.ttf' % (SERVER_FONT_DIR, pack, file_name))
        if given:
            record.update(names=given['names'], weight=given['weight'])
        if record['italic']:
            sys.exit('%s: italic faces are not handled by this tool' % name)
        style = 'bold' if record['bold'] else 'regular'
        faces = families.setdefault(record['name'], {})
        if style in faces:
            sys.exit('%s: two %s files of the family %r' % (name, style, record['name']))
        with open(os.path.join(pack_dir, file_name), 'wb') as f:
            f.write(fontpack.odttf(ttf))
        faces[style] = {'file': '%s/%s' % (pack, file_name), 'record': record, 'ttf': ttf}
        print('%-30s %-30s %-7s %s  weight %d  %d bytes' % (file_name, record['name'], style, record['names'], record['weight'], len(ttf)))
    if given_names:
        sys.exit('%s: no font file for %s' % (NAMES_FILE, ', '.join(sorted(given_names))))
    if not families:
        sys.exit('no font files in ' + font_dir)
    fonts = []
    ttfs = []
    encoded = lambda record: base64.b64encode(fontpack.write_record(record)).decode('ascii')
    for family in sorted(families):
        faces = families[family]
        if 'regular' not in faces:
            sys.exit('the family %r has a bold file only' % family)
        regular = faces['regular']
        entry = {'file': regular['file'], 'name': family, 'names': regular['record']['names'], 'weight': regular['record']['weight'], 'record': encoded(regular['record'])}
        if 'bold' in faces:
            entry['bold'] = {'file': faces['bold']['file'], 'record': encoded(faces['bold']['record'])}
        fonts.append(entry)
        ttfs.append(regular['ttf'])
    # The font list shows the East Asian name (and tile) when the interface language is zh / ja / ko
    for east_asian in (False, True):
        for scale in fonttiles.SCALES:
            width, height = fonttiles.tile_size(scale)
            alpha = b''.join(
                fonttiles.render_name(ttf, f['names'][0] if east_asian and f['names'] and is_east_asian(f['names'][0]) else f['name'], scale)
                for f, ttf in zip(fonts, ttfs))
            with open(os.path.join(pack_dir, fonttiles.sprite_name(east_asian, scale)), 'wb') as f:
                f.write(fonttiles.encode_sprite(width, height, len(fonts), alpha))
    with io.open(os.path.join(pack_dir, 'pack.json'), 'w', encoding='utf-8', newline='\n') as f:
        f.write(json.dumps({'pack': pack, 'appRoot': app_root, 'fonts': fonts}, ensure_ascii=False, indent=1) + '\n')
    sums = []
    for name in sorted(os.listdir(pack_dir)):
        with open(os.path.join(pack_dir, name), 'rb') as f:
            sums.append('%s  %s/fonts/%s/%s' % (hashlib.sha256(f.read()).hexdigest(), app_root, pack, name))
    with io.open(os.path.join(out_dir, 'SHA256SUMS'), 'w', encoding='utf-8', newline='\n') as f:
        f.write('\n'.join(sums) + '\n')
    print('%d families, %d files in %s' % (len(fonts), len(sums), pack_dir))


if __name__ == '__main__':
    if len(sys.argv) not in (4, 5):
        sys.exit('usage: python build_pack.py <font dir> <out dir> <pack> [app root]')
    build(*sys.argv[1:])
