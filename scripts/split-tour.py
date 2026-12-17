# Cuts the tour recording into one clip per screen, using the magenta frames the tour shows between screens.
# Usage: python3 split-tour.py tour.mp4 outdir names.json   (FFMPEG env var: path to ffmpeg)
import subprocess, sys, json, os
import numpy as np
FF = os.environ.get("FFMPEG", "ffmpeg")
src, out, names = sys.argv[1], sys.argv[2], json.load(open(sys.argv[3], encoding="utf-8"))
os.makedirs(out, exist_ok=True)
W, H, FPS = 24, 52, 30
proc = subprocess.Popen([FF, "-v", "error", "-i", src, "-vf", f"fps={FPS},scale={W}:{H}", "-f", "rawvideo", "-pix_fmt", "rgb24", "-"], stdout=subprocess.PIPE)
mag = []
while True:
    b = proc.stdout.read(W * H * 3)
    if len(b) < W * H * 3: break
    c = np.frombuffer(b, np.uint8).reshape(H, W, 3)[8:44, 4:20].reshape(-1, 3).mean(0)
    mag.append(bool(c[0] > 200 and c[1] < 80 and c[2] > 200))
iv, s = [], None
for k, m in enumerate(mag + [False]):
    if m and s is None: s = k
    if not m and s is not None: iv.append((s / FPS, (k - 1) / FPS)); s = None
print("frames", len(mag), "seconds", len(mag) / FPS, "markers", len(iv))
segs = [(iv[j][1], iv[j + 1][0]) for j in range(len(iv) - 1)]
print("segments", len(segs), "names", len(names))
for j, (a, b) in enumerate(segs):
    a += 0.2; b -= 0.1
    if b - a < 0.8: continue
    nm = names[j] if j < len(names) else f"extra{j}"
    fn = os.path.join(out, f"{j + 1:02d}_{nm}.mp4")
    subprocess.check_call([FF, "-v", "error", "-y", "-ss", f"{a:.3f}", "-i", src, "-t", f"{b - a:.3f}", "-vf", f"fps={FPS},format=yuv420p",
                           "-c:v", "libx264", "-crf", "20", "-preset", "veryfast", "-movflags", "+faststart", "-an", fn])
    print(fn, round(b - a, 1))
