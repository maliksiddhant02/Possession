"""Cuts the real-board footage in public/real/*.mov (upright phone video) into the clips the film uses.

  python scripts/real-clips.py

heartbeat.mp4: follows the board's red power light so a handheld shot sits still, 1.7% faster so its beat lands on the music.
switching.mp4: Studio and the board in one take. The click is at 2.99 s and the real light comes on at 3.36 s. The landing page gets a longer cut of it.
"""
import glob, os, subprocess, tempfile
import numpy as np
from PIL import Image

os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'public', 'real'))
VIDEO = os.path.abspath('../..')
B = 60 / 122


def ffmpeg(*args): subprocess.run(f'npx remotion ffmpeg -y -loglevel error {" ".join(args)}', shell=True, check=True, cwd=VIDEO)


SDR = 'zscale=t=linear:npl=203,format=gbrpf32le,zscale=p=bt709,tonemap=mobius:desat=0,zscale=t=bt709:m=bt709:r=tv,format=yuv420p'  # the phone films in HDR
H264 = '-c:v libx264 -crf 16 -preset slow -pix_fmt yuv420p -an'
ffmpeg('-ss 28.05 -t 7.6 -i public/real/studio-live-switching.mov -r 60 -vf', f'"{SDR}"', H264, 'public/real/switching.mp4')
# the landing page's clip: Studio and the board side by side, for longer
with tempfile.TemporaryDirectory() as tmp:
    ffmpeg('-ss 30.4 -t 8.4 -i public/real/studio-live-switching.mov -r 30 -vf', f'"{SDR}" -q:v 2 "{tmp}/%04d.jpg"')
    for f in glob.glob(f'{tmp}/*.jpg'):
        im = Image.open(f); both = Image.new('RGB', (1280, 640))
        for k, (x, y, w) in enumerate([(0, 78, 735), (415, 1500, 380)]): both.paste(im.crop((x, y, x + w, y + w)).resize((640, 640), Image.LANCZOS), (640 * k, 0))
        both.save(f, quality=95)
    ffmpeg(f'-framerate 30 -i "{tmp}/%04d.jpg" -c:v libx264 -crf 25 -preset slow -pix_fmt yuv420p -an -movflags +faststart ../apps/seance-studio/public/real-board.mp4')

with tempfile.TemporaryDirectory() as tmp:
    ffmpeg('-ss 23.85 -t 2.2 -i public/real/heartbeat-keep-on-board.mov -q:v 1', f'"{tmp}/%04d.jpg"')
    files = sorted(glob.glob(f'{tmp}/*.jpg')); at = []
    for i, f in enumerate(files):
        im = np.asarray(Image.open(f).resize((270, 480)), float)[300:]
        ys, xs = np.nonzero((im[..., 0] > 200) & (im[..., 1] < 130) & (im[..., 2] < 140))
        if len(xs) >= 24: at.append((i, xs.mean() * 4, (ys.mean() + 300) * 4))
    i, x, y = np.array(at).T; n = np.arange(len(files)); g = np.exp(-np.arange(-15, 16) ** 2 / 50); g /= g.sum()
    smooth = lambda v: np.convolve(np.pad(np.interp(n, i, v), 15, 'edge'), g, 'valid')
    W, H = 800, 450
    for f, cx, cy in zip(files, smooth(x), smooth(y)):
        l, t = cx - 25 - W / 2, cy - 10 - H * .42
        Image.open(f).transform((1920, 1080), Image.AFFINE, (W / 1920, 0, l, 0, H / 1080, t), Image.BICUBIC).save(f, quality=96)
    ffmpeg(f'-framerate 61 -i "{tmp}/%04d.jpg" -r 60', H264, 'public/real/heartbeat.mp4')
