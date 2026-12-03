# Contact sheet: python scripts/sheet.py <out.jpg> <columns> <images...>  (file names are printed on the frames)
import sys, os
from PIL import Image, ImageDraw
out, cols, fs = sys.argv[1], int(sys.argv[2]), sys.argv[3:]
w = 1920 // cols; h = w * 9 // 16
s = Image.new('RGB', (w * cols, -(-len(fs) // cols) * h))
for i, f in enumerate(fs):
    im = Image.open(f).convert('RGB').resize((w, h)); d = ImageDraw.Draw(im); n = os.path.splitext(os.path.basename(f))[0]
    d.rectangle((0, 0, 8 + 7 * len(n), 16), fill='black'); d.text((4, 2), n, fill='yellow'); s.paste(im, (i % cols * w, i // cols * h))
s.save(out, quality=88)
