# Cuts the tour recording into one clip per screen. Between screens the tour shows a marker: top half magenta,
# bottom half six black/white bars giving the screen number in binary (left bar = 32). The simulator records only changed frames, so the
# video is first made constant-rate (30 fps), then each clip is cut from that copy.
# Usage: python3 split-tour.py tour.mp4 outdir names.json   (FFMPEG env var: path to ffmpeg)
import subprocess, sys, json, os
import numpy as np
FF = os.environ.get("FFMPEG", "ffmpeg")
src, out, names = sys.argv[1], sys.argv[2], json.load(open(sys.argv[3], encoding="utf-8"))
os.makedirs(out, exist_ok=True)
FPS = 30
cfr = os.path.join(os.path.dirname(os.path.abspath(out)), "tour-cfr.mp4")
subprocess.check_call([FF, "-v", "error", "-y", "-i", src, "-vf", f"fps={FPS},format=yuv420p", "-c:v", "libx264", "-preset", "ultrafast", "-crf", "14", "-g", str(FPS), "-an", cfr])
W, H = 48, 52
proc = subprocess.Popen([FF, "-v", "error", "-i", cfr, "-vf", f"scale={W}:{H}", "-f", "rawvideo", "-pix_fmt", "rgb24", "-"], stdout=subprocess.PIPE)
tags = []
while True:
    b = proc.stdout.read(W * H * 3)
    if len(b) < W * H * 3: break
    a = np.frombuffer(b, np.uint8).reshape(H, W, 3).astype(int)
    top = a[6:20, 8:40].reshape(-1, 3).mean(0)
    if top[0] > 190 and top[1] < 90 and top[2] > 190:
        n = 0
        for i in range(6):
            x = int((i + 0.5) * W / 6)
            n = n * 2 + (1 if a[34:46, x - 1:x + 2].mean() > 128 else 0)
        tags.append(n)
    else:
        tags.append(None)
# marker runs: (number, first frame, last frame)
runs, k = [], 0
while k < len(tags):
    if tags[k] is None: k += 1; continue
    j = k
    while j + 1 < len(tags) and tags[j + 1] is not None: j += 1
    vals = [t for t in tags[k:j + 1]]
    runs.append((max(set(vals), key=vals.count), k, j)); k = j + 1
print("frames", len(tags), "seconds", round(len(tags) / FPS, 1), "markers", [r[0] for r in runs])
# Recording started late and missed the first marker: the part before the first marker found is the previous clip.
if runs and runs[0][0] > 1 and runs[0][1] / FPS > 1.5:
    n0 = runs[0][0] - 1
    nm = (names[n0 - 1] if 1 <= n0 <= len(names) else f"extra{n0}") + "_from_start"
    fn = os.path.join(out, f"{n0:02d}_{nm}.mp4")
    b = runs[0][1] / FPS - 0.07
    subprocess.check_call([FF, "-v", "error", "-y", "-i", cfr, "-t", f"{b:.3f}", "-c:v", "libx264", "-crf", "20", "-preset", "veryfast", "-pix_fmt", "yuv420p", "-movflags", "+faststart", "-an", fn])
    print(fn, round(b, 1))
for (n, a0, a1), (n2, b0, b1) in zip(runs, runs[1:]):
    a = (a1 + 1) / FPS + 0.1; b = b0 / FPS - 0.07
    if b - a < 0.8: continue
    nm = names[n - 1] if 1 <= n <= len(names) else f"extra{n}"
    if n2 != n + 1: nm += f"_and_more"; print("missing marker after", n)
    fn = os.path.join(out, f"{n:02d}_{nm}.mp4")
    subprocess.check_call([FF, "-v", "error", "-y", "-ss", f"{a:.3f}", "-i", cfr, "-t", f"{b - a:.3f}", "-c:v", "libx264", "-crf", "20", "-preset", "veryfast", "-pix_fmt", "yuv420p", "-movflags", "+faststart", "-an", fn])
    print(fn, round(b - a, 1))
