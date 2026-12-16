"""One-off: photo -> public/portrait.webp (the real photo, garden removed) and assets/portrait.png (tones for the dots).
The photo is only read, and everything runs on this computer. Pixels of the face, hair and shirt are copied as they are;
only the outermost edge pixels, which have garden mixed into them, get that green taken out.

    pip install numpy pillow onnxruntime
    python scripts/cutout.py path/to/modnet.onnx      (Apache-2.0, huggingface.co/Xenova/modnet)
"""
import sys
import numpy as np
import onnxruntime as ort
from PIL import Image, ImageDraw, ImageFilter

PHOTO = 'Natural Portrait by the Garden Fence.png'
BOX = (330, 0, 1440, 951)  # the person, in photo pixels
# rough outline traced on the photo: keeps the fence posts out, the model decides the exact edge
OUTLINE = [(372, 951), (380, 900), (392, 840), (410, 780), (440, 725), (480, 675), (530, 648), (600, 622), (660, 600), (715, 572), (745, 550), (757, 535),
  (742, 505), (722, 470), (706, 430), (697, 395), (690, 378), (664, 360), (652, 318), (643, 294), (682, 280), (683, 262), (674, 235), (665, 196), (642, 170), (631, 135), (645, 102), (668, 76),
  (690, 55), (720, 36), (760, 29), (797, 24), (806, 8), (830, 14), (850, 26), (890, 40), (940, 33), (980, 46), (1010, 64), (1035, 92), (1055, 120), (1064, 150), (1070, 190),
  (1062, 230), (1050, 265), (1036, 293), (1043, 320), (1040, 360), (1025, 400), (1002, 418), (988, 420), (986, 470), (986, 508), (1012, 516), (1035, 545), (1060, 582), (1120, 602),
  (1200, 640), (1285, 690), (1310, 730), (1340, 790), (1370, 870), (1395, 951)]

photo = Image.open(PHOTO).convert('RGB').crop(BOX)
W, H = photo.size
rgb = np.asarray(photo, np.float32) / 255


def blur(a, r):
    """box blur, twice, with edges repeated"""
    for _ in range(2):
        for axis in (0, 1):
            pad = [(0, 0)] * a.ndim
            pad[axis] = (r + 1, r)
            c = np.cumsum(np.pad(a, pad, mode='edge'), axis=axis, dtype=np.float64)
            n = a.shape[axis]
            hi, lo = np.take(c, range(2 * r + 1, 2 * r + 1 + n), axis=axis), np.take(c, range(0, n), axis=axis)
            a = ((hi - lo) / (2 * r + 1)).astype(np.float32)
    return a


def smooth(lo, hi, v):
    t = np.clip((v - lo) / (hi - lo), 0, 1)
    return t * t * (3 - 2 * t)


# 1. the model's matte
session = ort.InferenceSession(sys.argv[1], providers=['CPUExecutionProvider'])
h = 640
w = round(W / H * h / 32) * 32
x = np.asarray(photo.resize((w, h), Image.LANCZOS), np.float32) / 127.5 - 1
matte = session.run(None, {session.get_inputs()[0].name: x.transpose(2, 0, 1)[None]})[0][0, 0]
matte = np.asarray(Image.fromarray(matte).resize((W, H), Image.BICUBIC)).clip(0, 1)

# 2. sharpen it against the full-size photo (guided filter), so single curls are followed
lum = rgb @ np.array([0.3, 0.59, 0.11], np.float32)
green = rgb[..., 1] - np.maximum(rgb[..., 0], rgb[..., 2])
fine = matte.copy()
for guide, r, eps in ((lum, 7, 2e-4),):
    mg, mm = blur(guide, r), blur(fine, r)
    a = (blur(guide * fine, r) - mg * mm) / (blur(guide * guide, r) - mg * mg + eps)
    b = mm - a * mg
    fine = blur(a, r) * guide + blur(b, r)
fine = fine.clip(0, 1)

mask = Image.new('L', (W, H))
ImageDraw.Draw(mask).polygon([(px - BOX[0], py - BOX[1]) for px, py in OUTLINE], fill=255)
inner = np.asarray(mask.filter(ImageFilter.MinFilter(31)), np.float32) / 255
outer = np.asarray(mask.filter(ImageFilter.MaxFilter(31)), np.float32) / 255
hair = smooth(300, 270, np.arange(H, dtype=np.float32))[:, None]
alpha = matte * (1 - hair) + fine * hair
alpha = np.maximum(alpha, blur(inner, 3) ** 2) * blur(outer, 3)
alpha = smooth(0.06, 0.94, alpha)
np.save(sys.argv[2], np.stack([matte, fine, alpha])) if len(sys.argv) > 2 else None

# 3. take the garden out of the half-transparent edge
solid, empty = (alpha > 0.97).astype(np.float32)[..., None], (alpha < 0.03).astype(np.float32)[..., None]


def around(sel, r):
    return blur(rgb * sel, r) / np.maximum(blur(sel, r), 1e-4), blur(sel, r)


fg, seen = around(solid, 9)
wide, _ = around(solid, 30)
fg = np.where(seen > 0.01, fg, wide)
bg, _ = around(empty, 12)
A = alpha[..., None]
clean = np.clip((rgb - (1 - A) * bg) / np.maximum(A, 0.15), 0, 1)
trust = smooth(0.25, 0.95, A)
edge = clean * trust + fg * (1 - trust)
color = np.where(A > 0.985, rgb, edge)  # everything solid is the untouched photo

out = np.dstack([color, alpha])
Image.fromarray((out * 255 + 0.5).astype(np.uint8), 'RGBA').save('public/portrait.webp', quality=93, method=6, exact=True, alpha_quality=100)

# 4. tones for the dots: shadows lifted and some local contrast, so curls and beard still read in black and white
m, n = blur(lum * alpha, 14) / np.maximum(blur(alpha, 14), 0.05), None
dev = np.sqrt(np.maximum(blur(alpha * (lum - m) ** 2, 20) / np.maximum(blur(alpha, 20), 0.05), 0)) + 0.035
base = np.interp(lum, [0, 0.1, 0.25, 0.42, 0.58, 0.7, 0.82, 1], [0, 0.05, 0.14, 0.26, 0.46, 0.66, 0.88, 1])
cloth = smooth(0.0, 0.12, rgb[..., 2] - rgb[..., 0])
tone = np.clip(base * (1 - 0.42 * cloth) + (lum - m) / dev * 0.13, 0, 1)
t = (tone * 255).astype(np.uint8)
Image.fromarray(np.dstack([t, t, t, (alpha * 255).astype(np.uint8)]), 'RGBA').save('assets/portrait.png', optimize=True)
print('cut out', W, 'x', H, 'solid', round(float((alpha > 0.985).mean()), 3), 'edge', round(float(((alpha > 0.02) & (alpha < 0.985)).mean()), 4))
