"""Encode a contiguous 000000.png sequence without replacing existing output."""
import argparse
import os
from pathlib import Path
import shutil
import subprocess
import tempfile

from PIL import Image


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("frames", type=Path)
    parser.add_argument("output", type=Path, help="MP4, WebM or GIF")
    parser.add_argument("--fps", required=True, type=int)
    parser.add_argument("--audio", type=Path, help="Optional soundtrack for MP4")
    parser.add_argument("--alpha", action="store_true", help="Transparent WebM or binary-alpha GIF")
    parser.add_argument("--loop", action="store_true", help="Repeat a GIF indefinitely")
    parser.add_argument("--ffmpeg", default=os.getenv("FFMPEG", "ffmpeg"))
    a = parser.parse_args()
    ext = a.output.suffix.lower()
    if ext not in (".webm", ".mp4", ".gif") or not 1 <= a.fps <= 240:
        parser.error("Expected mp4, webm or gif at 1–240 integer fps")
    if ext == ".gif" and 100 % a.fps:
        parser.error("Select a frame rate with whole centiseconds for GIF, e.g. 20 or 25")
    if a.loop and ext != ".gif":
        parser.error("--loop is a GIF playback flag")
    if a.alpha and ext == ".mp4":
        parser.error("Use WebM for continuous alpha")
    if a.audio and (ext != ".mp4" or not a.audio.is_file()):
        parser.error("Supply a readable audio file with MP4")
    if a.output.exists() or a.output.is_symlink():
        parser.error("Output already exists. Choose a new file")
    if not shutil.which(a.ffmpeg):
        parser.error("Pass --ffmpeg or set FFMPEG to an executable")
    frames = sorted(a.frames.glob("*.png"))
    if not frames or any(f.name != f"{i:06}.png" for i, f in enumerate(frames)):
        parser.error("Use a dedicated directory containing only 000000.png, 000001.png etc. with no gaps")
    size = None
    lo, hi = 255, 0
    for path in frames:
        with Image.open(path) as im:
            if im.format != "PNG" or getattr(im, "n_frames", 1) != 1:
                parser.error(f"Expected a still PNG at {path}")
            if size and size != im.size:
                parser.error(f"Size changed at {path.name}")
            size = im.size
            channel = im.convert("RGBA").getchannel("A")
            low, high = channel.getextrema()
            lo, hi = min(lo, low), max(hi, high)
    if ext != ".gif" and any(s % 2 for s in size):
        parser.error("Render even width and height for 4:2:0")
    if a.alpha and (lo == 255 or hi == 0):
        parser.error("Alpha requested but sequence is completely opaque or invisible")
    if not a.alpha and lo < 255:
        parser.error("Composite on the intended background first or use --alpha with WebM/GIF")
    duration = len(frames) / a.fps
    cmd = [a.ffmpeg, "-nostdin", "-v", "error", "-n", "-framerate", str(a.fps),
           "-start_number", "0", "-i", str(a.frames / "%06d.png")]
    if a.audio:
        cmd += ["-i", str(a.audio), "-map", "0:v:0", "-map", "1:a:0", "-af", "apad",
                "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-t", str(duration)]
    if ext == ".mp4":
        cmd += ["-c:v", "libx264", "-crf", "16", "-pix_fmt", "yuv420p", "-movflags", "+faststart"]
    elif ext == ".webm":
        cmd += ["-c:v", "libvpx-vp9", "-pix_fmt", "yuva420p" if a.alpha else "yuv420p",
                "-b:v", "0", "-crf", "18", "-auto-alt-ref", "0"]
    else:
        reserve = int(a.alpha)
        graph = (f"[0:v]split[x][y];[x]palettegen=reserve_transparent={reserve}[p];"
                 "[y][p]paletteuse=dither=bayer:bayer_scale=3:alpha_threshold=128")
        cmd += ["-filter_complex", graph, "-loop", "0" if a.loop else "-1"]
    a.output.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=a.output.parent) as folder:
        tmp = Path(folder) / ("encoded" + ext)
        subprocess.run(cmd + [str(tmp)], check=True)
        with tmp.open("rb") as src, a.output.open("xb") as dst:
            shutil.copyfileobj(src, dst)
    print(f"{a.output} | {size[0]}x{size[1]} | {len(frames)} source frames | {duration:.4f} s")


if __name__ == "__main__":
    main()
