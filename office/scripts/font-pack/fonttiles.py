"""Name tiles of the editor's font list (web-apps ComboBoxFonts: sdkjs/common/Images/fonts_thumbnail*.png.bin).

A sprite is a 12-byte header (width, height of one tile, tile count — big-endian int32) and the alpha
of every pixel, tile after tile: a 0 byte is followed by a run length (1 to 255) of fully transparent
pixels, any other byte is the alpha of one pixel.

The official generator (core: DesktopEditor/fontengine/ApplicationFontsWorker.cpp SaveThumbnails)
draws each font's name with the font itself: 14 pt at 96 dpi x scale, 5 mm from the left, baseline
2 mm above the bottom of the tile. render_name does the same with Pillow; against the official tiles
(NanumGothic, Arial, every scale) the boxes of the drawn text are within a pixel.
"""
import io
import math
import struct

from fontTools.ttLib import TTFont
from PIL import Image, ImageDraw, ImageFont

SCALES = [1, 1.25, 1.5, 1.75, 2]


def sprite_name(east_asian, scale):
    return 'fonts_thumbnail%s%s.png.bin' % ('_ea' if east_asian else '', '' if scale == 1 else '@%gx' % scale)


def tile_size(scale):
    return int(300 * scale), int(28 * scale)


def encode_sprite(width, height, count, alpha: bytes) -> bytes:
    assert len(alpha) == width * height * count
    out = bytearray(struct.pack('>iii', width, height, count))
    i = 0
    while i < len(alpha):
        if alpha[i]:
            out.append(alpha[i])
            i += 1
            continue
        j = i
        while j < len(alpha) and j - i < 255 and alpha[j] == 0:
            j += 1
        out += bytes([0, j - i])
        i = j
    return bytes(out)


def decode_sprite(data: bytes):
    """(width, height, count, alpha). Raises when the bytes do not end exactly at the last tile."""
    width, height, count = struct.unpack_from('>iii', data, 0)
    alpha = bytearray(width * height * count)
    i = 0
    p = 12
    while p < len(data):
        value = data[p]
        p += 1
        if value:
            alpha[i] = value
            i += 1
        else:
            i += data[p]
            p += 1
    if i != len(alpha):
        raise ValueError('%d pixels in the data, %d in the header' % (i, len(alpha)))
    return width, height, count, bytes(alpha)


def render_name(ttf: bytes, text: str, scale: float) -> bytes:
    """The alpha of one tile. Glyphs are placed by their unrounded advance widths, the baseline is
    floored: that is what matches the official tiles."""
    width, height = tile_size(scale)
    dpi = 96 * scale
    size = 14 * dpi / 72
    x = 5 * dpi / 25.4
    baseline = math.floor(height - 2 * dpi / 25.4)
    image = Image.new('L', (width, height), 0)
    draw = ImageDraw.Draw(image)
    face = ImageFont.truetype(io.BytesIO(ttf), size, layout_engine=ImageFont.Layout.BASIC)
    font = TTFont(io.BytesIO(ttf), lazy=True)
    cmap = font.getBestCmap()
    advances = font['hmtx']
    upm = font['head'].unitsPerEm
    for ch in text:
        if ord(ch) not in cmap:
            raise ValueError('the font has no glyph for %r of %r' % (ch, text))
        draw.text((x, baseline), ch, fill=255, font=face, anchor='ls')
        x += advances[cmap[ord(ch)]][0] * size / upm
    return image.tobytes()
