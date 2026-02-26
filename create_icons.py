"""Generate simple PNG icons for the Chrome extension using only standard library."""
import struct
import zlib
import os

def create_png(width, height, rgba_func):
    """Create a PNG file from an rgba_func(x, y) -> (r, g, b, a)."""
    raw = b''
    for y in range(height):
        raw += b'\x00'  # filter: none
        for x in range(width):
            r, g, b, a = rgba_func(x, y)
            raw += struct.pack('BBBB', r, g, b, a)

    def chunk(ctype, data):
        c = ctype + data
        crc = struct.pack('>I', zlib.crc32(c) & 0xffffffff)
        return struct.pack('>I', len(data)) + c + crc

    ihdr = struct.pack('>IIBBBBB', width, height, 8, 6, 0, 0, 0)
    return (b'\x89PNG\r\n\x1a\n' +
            chunk(b'IHDR', ihdr) +
            chunk(b'IDAT', zlib.compress(raw)) +
            chunk(b'IEND', b''))

def icon_pixel(x, y, size):
    """Generate a purple gradient icon with a K+sparkle design."""
    cx, cy = size / 2, size / 2
    # Normalized coords
    nx, ny = x / size, y / size

    # Rounded rect mask
    r = size * 0.18
    inside = True
    if x < r and y < r:
        inside = ((x - r)**2 + (y - r)**2) <= r**2
    elif x > size - r - 1 and y < r:
        inside = ((x - (size - r - 1))**2 + (y - r)**2) <= r**2
    elif x < r and y > size - r - 1:
        inside = ((x - r)**2 + (y - (size - r - 1))**2) <= r**2
    elif x > size - r - 1 and y > size - r - 1:
        inside = ((x - (size - r - 1))**2 + (y - (size - r - 1))**2) <= r**2

    if not inside:
        return (0, 0, 0, 0)

    # Purple gradient background
    t = nx * 0.6 + ny * 0.4
    r_c = int(88 + t * 30)   # 88 -> 118
    g_c = int(72 + t * 20)   # 72 -> 92
    b_c = int(199 + t * 30)  # 199 -> 229

    # Draw "K" letter
    kx = (x - size * 0.25) / size
    ky = (y - size * 0.2) / size
    kw = size * 0.06  # stroke width
    in_k = False

    # Vertical bar of K
    if size * 0.3 <= x <= size * 0.3 + kw and size * 0.22 <= y <= size * 0.78:
        in_k = True

    # Upper diagonal of K
    tx = x - size * 0.3 - kw
    ty = y - size * 0.5
    if tx >= 0 and tx <= size * 0.28:
        expected_y = -tx
        if abs(ty - expected_y) < kw * 0.8:
            in_k = True

    # Lower diagonal of K
    if tx >= 0 and tx <= size * 0.28:
        expected_y = tx
        if abs(ty - expected_y) < kw * 0.8:
            in_k = True

    # Sparkle (4-point star) in top-right
    sx, sy = size * 0.72, size * 0.28
    spark_size = size * 0.15
    dx, dy = abs(x - sx), abs(y - sy)
    in_sparkle = False
    if dx + dy < spark_size:
        if dx < kw * 0.6 or dy < kw * 0.6:
            in_sparkle = True

    if in_k or in_sparkle:
        # White with slight transparency
        return (255, 255, 255, 240)

    return (r_c, g_c, b_c, 255)

sizes = [16, 48, 128]
os.makedirs('icons', exist_ok=True)

for s in sizes:
    data = create_png(s, s, lambda x, y, sz=s: icon_pixel(x, y, sz))
    path = f'icons/icon{s}.png'
    with open(path, 'wb') as f:
        f.write(data)
    print(f'Created {path} ({len(data)} bytes)')

print('Done!')
