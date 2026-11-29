# Draws the home-screen icons from the approved mockup screenshot (kept outside the repo).
# Run: python3 scripts/make-icon.py <mockup.png> public
import math, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageChops
SRC, OUT = sys.argv[1], sys.argv[2]
N = 1024
def lerp(a, b, t): return tuple(int(a[i] + (b[i] - a[i]) * t) for i in range(3))

# 1. Shapes from the approved mockup's header: LOY wordmark and the runners.
mock = Image.open(SRC).convert('RGB').crop((315, 375, 720, 470))
a = np.asarray(mock).astype(int)
white = ((a[..., 0] > 150) & (a[..., 1] > 150) & (a[..., 2] > 150)).astype(np.uint8) * 255
mask = Image.fromarray(white)
def smooth(m, w):
    s = w / m.width
    big = m.resize((w, int(m.height * s)), Image.LANCZOS).filter(ImageFilter.GaussianBlur(s * 0.75))
    return big.point(lambda v: 0 if v < 100 else 255 if v > 155 else int((v - 100) * 255 / 55))
loy = smooth(mask.crop((135, 0, 362, 67)), 760)
run = smooth(mask.crop((5, 0, 113, 67)), 330)

# 2. Scene: dusk sky, sunset, pier, water, dune grass.
img = Image.new('RGB', (N, N)); px = img.load()
horizon = 700
stops = [(0, (5, 12, 34)), (0.45, (18, 36, 100)), (0.78, (110, 60, 120)), (1.0, (255, 140, 45))]
for y in range(N):
    if y < horizon:
        t = y / horizon
        for (p, ca), (q, cb) in zip(stops, stops[1:]):
            if p <= t <= q: c = lerp(ca, cb, (t - p) / (q - p)); break
    else:
        c = lerp((30, 50, 110), (5, 12, 30), ((y - horizon) / (N - horizon)) ** 0.7)
    for x in range(N): px[x, y] = c
glow = Image.new('L', (N, N), 0); ImageDraw.Draw(glow).ellipse((660 - 300, horizon - 260, 660 + 300, horizon + 260), fill=170)
img.paste(Image.new('RGB', (N, N), (255, 135, 45)), (0, 0), glow.filter(ImageFilter.GaussianBlur(80)))
sun = Image.new('RGBA', (N, N), (0, 0, 0, 0)); sd = ImageDraw.Draw(sun)
R, cx, cy = 125, 640, horizon - 30
for r in range(R, 0, -2): sd.ellipse((cx - r, cy - r, cx + r, cy + r), fill=lerp((255, 220, 120), (255, 120, 30), r / R) + (255,))
cut = Image.new('L', (N, N), 0); ImageDraw.Draw(cut).rectangle((0, 0, N, horizon), fill=255)
img.paste(sun, (0, 0), ImageChops.multiply(sun.split()[3], cut))
d = ImageDraw.Draw(img, 'RGBA')
for i, y in enumerate(range(horizon + 12, horizon + 120, 20)):
    w = int(110 * (1 - i * 0.16)); d.rounded_rectangle((cx - w, y, cx + w, y + 6), 3, fill=(255, 150, 60, 170 - i * 25))
dark = (8, 14, 28)
deck = horizon - 60
d.rectangle((540, deck, 1024, deck + 13), fill=dark); d.rectangle((540, deck - 28, 1024, deck - 22), fill=dark)
for x in range(556, 1024, 52):
    d.rectangle((x, deck - 28, x + 6, deck), fill=dark); d.rectangle((x, deck + 13, x + 10, horizon + 26), fill=dark)
# swooshes (blue over orange), like the header
def swoosh(y0, amp, col, w0, x0=-40, x1=N + 40, ph=0.0):
    top = [(x, y0 + amp * math.sin((x - x0) / (x1 - x0) * math.pi * 1.3 + ph)) for x in range(x0, x1, 6)]
    bot = [(x, y + w0 * (0.35 + 0.65 * math.sin((x - x0) / (x1 - x0) * math.pi))) for x, y in reversed(top)]
    d.polygon(top + bot, fill=col)
swoosh(800, -40, (40, 110, 255, 255), 34, ph=0.2)
swoosh(855, -36, (255, 135, 30, 255), 26, ph=0.35)
# dune grass at the corners
rng = np.random.default_rng(7)
def grass(xc, side):
    for _ in range(46):
        x = xc + rng.uniform(-150, 150); h = rng.uniform(150, 360); lean = side * rng.uniform(10, 90)
        pts = [(x + lean * (t ** 2), N + 10 - h * t) for t in np.linspace(0, 1, 12)]
        d.line(pts, fill=(4, 8, 18, 255), width=int(rng.uniform(4, 9)))
        if False:
            tx, ty = pts[-1]; d.ellipse((tx - 6, ty - 22, tx + 6, ty + 4), fill=(4, 8, 18, 255))
grass(70, 1); grass(960, -1)

# 3. Logo: metallic fill, dark outline, soft shadow.
def place(m, x, y, fill_top, fill_bot):
    W, H = m.size
    outline = m.filter(ImageFilter.MaxFilter(13))
    sh = Image.new('L', (N, N), 0); sh.paste(outline, (x + 10, y + 14))
    img.paste(Image.new('RGB', (N, N), (0, 0, 0)), (0, 0), sh.filter(ImageFilter.GaussianBlur(12)).point(lambda v: int(v * 0.6)))
    ol = Image.new('L', (N, N), 0); ol.paste(outline, (x, y))
    img.paste(Image.new('RGB', (N, N), (10, 20, 45)), (0, 0), ol)
    grad = Image.new('RGB', (W, H)); g = grad.load()
    for yy in range(H):
        c = lerp(fill_top, fill_bot, yy / max(1, H - 1))
        for xx in range(W): g[xx, yy] = c
    img.paste(grad, (x, y), m)
place(run, (N - run.width) // 2 - 10, 120, (255, 255, 255), (205, 215, 235))
place(loy, (N - loy.width) // 2, 330, (255, 255, 255), (190, 200, 220))

img.save(OUT + '/icon-master.png')
for s, name in [(512, 'icon-512.png'), (192, 'icon-192.png'), (180, 'apple-touch-icon.png')]:
    img.resize((s, s), Image.LANCZOS).save(OUT + '/' + name, optimize=True)
