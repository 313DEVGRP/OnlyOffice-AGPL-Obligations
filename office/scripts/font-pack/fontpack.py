"""Font data in the formats of the self-hosted ONLYOFFICE editor (documentserver 9.3.0-138).

The official generator (core: DesktopEditor/fontengine/ApplicationFonts.cpp CFontList::Add and
NSFonts::ToBuffer, run by documentserver-generate-allfonts.sh) writes, for one font file:
  - the web font file: the TrueType file with its first 32 bytes XOR-ed with a fixed key
  - one "selection" record in AllFonts.js g_fonts_selection_bin: the names, flags, panose, ranges,
    weight and metrics the editor picks a font by
This module makes both from a font file with fontTools, without the generator.

Check it against the catalog of the asset folder before trusting a new editor version:
  python fontpack.py verify <AllFonts.js> <web font file from <APP_ROOT>/fonts/>
prints "DIFF none" when the record made here equals the catalog's record of that font.
"""
import base64
import io
import json
import re
import struct
import sys

ODTTF_KEY = bytes([0xA0, 0x66, 0xD6, 0x20, 0x14, 0x96, 0x47, 0xFA, 0x95, 0x69, 0xB8, 0x50, 0xB0, 0x41, 0x49, 0x48])

FORMAT_TRUETYPE = 1  # NSFonts::EFontFormat fontTrueType (every glyf font of the catalog has 1)


def odttf(data: bytes) -> bytes:
    """XOR of the first 32 bytes: the same operation makes and restores a web font file."""
    return bytes(b ^ ODTTF_KEY[i % 16] for i, b in enumerate(data[:32])) + data[32:]


def read_catalog(path):
    """The globals AllFonts.js sets, as Python values."""
    text = io.open(path, encoding='utf-8').read()

    def array(name):
        return json.loads(re.search(r'window\["%s"\]\s*=\s*(\[.*?\]);' % re.escape(name), text, re.S).group(1))

    selection = re.search(r'window\["g_fonts_selection_bin"\]\s*=\s*"([^"]*)"', text).group(1)
    version = int(re.search(r'window\["__all_fonts_js_version__"\]\s*=\s*(\d+)', text).group(1))
    return {'version': version, 'files': array('__fonts_files'), 'infos': array('__fonts_infos'), 'selection': base64.b64decode(selection)}


def parse_selection(buf: bytes):
    """Version 2 records, as sdkjs reads them (common/libfont/map.js CFontSelect.fromStream)."""
    pos = 0

    def take(fmt):
        nonlocal pos
        value = struct.unpack_from(fmt, buf, pos)[0]
        pos += struct.calcsize(fmt)
        return value

    def utf8():
        nonlocal pos
        size = take('<i')
        value = buf[pos:pos + size].decode('utf-8')
        pos += size
        return value

    records = []
    for _ in range(take('<i')):
        start = pos
        size = take('<i')
        r = {'name': utf8()}
        r['names'] = [utf8() for _ in range(take('<i'))]
        r['path'] = utf8()
        r['index'] = take('<i')
        r['italic'] = take('<i')
        r['bold'] = take('<i')
        r['fixed'] = take('<i')
        panose = take('<i')
        r['panose'] = list(buf[pos:pos + panose])
        pos += panose
        r['ur'] = [take('<I') for _ in range(4)]
        r['cpr'] = [take('<I') for _ in range(2)]
        r['weight'] = take('<H')
        r['width'] = take('<H')
        r['familyClass'] = take('<h')
        r['format'] = take('<h')
        for key in ('avgCharWidth', 'ascent', 'descent', 'lineGap', 'xHeight', 'capHeight'):
            r[key] = take('<h')
        r['type'] = take('<H')
        if pos != start + size:
            raise ValueError('record %r: length field %d, read %d' % (r['name'], size, pos - start))
        records.append(r)
    if pos != len(buf):
        raise ValueError('bytes after the last record')
    return records


def write_record(r) -> bytes:
    """One record. It starts with its own length, like every version 2 record."""

    def utf8(text):
        data = text.encode('utf-8')
        return struct.pack('<i', len(data)) + data

    body = utf8(r['name']) + struct.pack('<i', len(r['names'])) + b''.join(utf8(n) for n in r['names']) + utf8(r['path'])
    body += struct.pack('<iiii', r['index'], r['italic'], r['bold'], r['fixed'])
    body += struct.pack('<i', 10) + bytes(r['panose'])
    body += struct.pack('<IIIIII', *r['ur'], *r['cpr'])
    body += struct.pack('<HHhh', r['weight'], r['width'], r['familyClass'], r['format'])
    body += struct.pack('<hhhhhh', r['avgCharWidth'], r['ascent'], r['descent'], r['lineGap'], r['xHeight'], r['capHeight'])
    body += struct.pack('<H', r['type'])
    return struct.pack('<i', len(body) + 4) + body


def font_record(font, path, face_index=0):
    """The record CFontList::Add makes for a font (font: fontTools TTFont, path: where the font
    would be on a DocumentServer — the editor only keeps the file name)."""
    os2 = font['OS/2']
    family_records = [r for r in font['name'].names if r.nameID == 1]
    # The generator opens fonts with "ignore typographic family", so the family is name ID 1, and
    # FreeType prefers the Windows English record (tt_face_get_name).
    unicode_records = [r for r in family_records if r.platformID == 0 or (r.platformID == 3 and r.platEncID in (0, 1, 10))]
    english = [r for r in unicode_records if r.platformID == 3 and (r.langID & 0x3FF) == 0x009]
    if not unicode_records:
        raise ValueError('no Unicode family name (name ID 1)')
    family = (english[-1] if english else unicode_records[0]).toUnicode()
    # Every other family name that neither contains the family nor is contained in it
    names = []
    for r in unicode_records:
        name = r.toUnicode()
        if name and family not in name and name not in family and name not in names:
            names.append(name)
    upm = font['head'].unitsPerEm
    scale = 1000.0 / upm if upm else 1.0
    code_pages = [getattr(os2, 'ulCodePageRange1', 0), getattr(os2, 'ulCodePageRange2', 0)]
    for table in font['cmap'].tables:  # a charset can be given by the cmap type alone
        bit = {0: 0x80000000, 2: 0x00020000, 3: 0x00040000, 4: 0x00100000, 5: 0x00080000, 6: 0x00200000}.get(table.platEncID) if table.platformID == 3 else None
        if bit:
            code_pages[0] |= bit
    p = os2.panose
    selection = os2.fsSelection

    def metric(value):  # C cast of a double to SHORT: toward zero
        return int(value * scale)

    return {
        'name': family, 'names': names, 'path': path, 'index': face_index,
        'italic': 1 if selection & (512 | 1) else 0, 'bold': 1 if selection & 32 else 0,
        'fixed': 1 if font['post'].isFixedPitch else 0,
        'panose': [p.bFamilyType, p.bSerifStyle, p.bWeight, p.bProportion, p.bContrast, p.bStrokeVariation, p.bArmStyle, p.bLetterForm, p.bMidline, p.bXHeight],
        'ur': [os2.ulUnicodeRange1, os2.ulUnicodeRange2, os2.ulUnicodeRange3, os2.ulUnicodeRange4], 'cpr': code_pages,
        'weight': os2.usWeightClass, 'width': os2.usWidthClass, 'familyClass': os2.sFamilyClass, 'format': FORMAT_TRUETYPE,
        'avgCharWidth': metric(os2.xAvgCharWidth), 'ascent': metric(os2.sTypoAscender), 'descent': metric(os2.sTypoDescender),
        'lineGap': metric(os2.sTypoLineGap), 'xHeight': metric(getattr(os2, 'sxHeight', 0)), 'capHeight': metric(getattr(os2, 'sCapHeight', 0)),
        'type': os2.fsType,
    }


def verify(catalog_path, web_font_path):
    from fontTools.ttLib import TTFont
    out = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')
    records = parse_selection(read_catalog(catalog_path)['selection'])
    font = TTFont(io.BytesIO(odttf(open(web_font_path, 'rb').read())), fontNumber=0, lazy=True)
    mine = font_record(font, '')
    same = [r for r in records if r['name'] == mine['name'] and r['bold'] == mine['bold'] and r['italic'] == mine['italic'] and r['index'] == 0]
    if not same:
        print('the catalog has no record named %r' % mine['name'], file=out)
    for theirs in same:
        diff = {k: [mine[k], theirs[k]] for k in mine if k != 'path' and mine[k] != theirs[k]}
        print(mine['name'], '|', theirs['path'], file=out)
        print('DIFF', json.dumps(diff, ensure_ascii=False) if diff else 'none', file=out)
    out.flush()
    return 0 if same and all(not {k for k in mine if k != 'path' and mine[k] != t[k]} for t in same) else 1


if __name__ == '__main__':
    if len(sys.argv) == 4 and sys.argv[1] == 'verify':
        sys.exit(verify(sys.argv[2], sys.argv[3]))
    sys.exit('usage: python fontpack.py verify <AllFonts.js> <web font file>')
