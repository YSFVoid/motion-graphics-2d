"""Decode short rendered clips and report timing, alpha and loop diagnostics as JSON."""
import argparse
from io import BytesIO
import json
import os
from pathlib import Path
import statistics
import subprocess

from PIL import Image, ImageChops, ImageStat


def read_pngs(pipe):
    while signature := pipe.read(8):
        if signature != bytes.fromhex("89504e470d0a1a0a"):
            raise ValueError("Invalid PNG stream")
        buf = BytesIO(signature)
        buf.seek(8)
        while True:
            header = pipe.read(8)
            if len(header) != 8:
                raise EOFError("Truncated PNG header")
            chunk = pipe.read(int.from_bytes(header[:4], "big") + 4)
            buf.write(header)
            buf.write(chunk)
            if header[4:] == b"IEND":
                break
        buf.seek(0)
        with Image.open(buf) as frame:
            yield frame.convert("RGBA")


def decode(a, info):
    if a.file.suffix.lower() in (".gif", ".webp"):
        with Image.open(a.file) as gif:
            info.update(size=list(gif.size), codec=gif.format.lower(), audio=False, repeat=gif.info.get("loop"))
            ms = []
            for index in range(gif.n_frames):
                gif.seek(index)
                gif.load()
                ms.append(gif.info.get("duration", 0))
                yield gif.convert("RGBA")
            info.update(seconds=sum(ms)/1000, delays_ms=sorted(set(ms)))
        return
    cmd = [a.ffprobe, "-v", "error", "-show_streams", "-show_format", "-of", "json", str(a.file)]
    meta = json.loads(subprocess.check_output(cmd))
    video = next(s for s in meta["streams"] if s["codec_type"] == "video")
    codec = video["codec_name"]
    info.update(size=[video["width"], video["height"]], codec=codec,
                audio=any(s["codec_type"] == "audio" for s in meta["streams"]),
                seconds=float(meta["format"]["duration"]), fps=video["avg_frame_rate"])
    cmd = [a.ffmpeg, "-v", "error", "-nostdin"]
    if codec == "vp9":
        cmd += ["-c:v", "libvpx-vp9"]
    cmd += ["-i", str(a.file), "-map", "0:v:0", "-an", "-fps_mode", "passthrough",
            "-pix_fmt", "rgba", "-c:v", "png", "-f", "image2pipe", "pipe:1"]
    with subprocess.Popen(cmd, stdout=subprocess.PIPE) as proc:
        try:
            yield from read_pngs(proc.stdout)
        finally:
            proc.stdout.close()
        if proc.wait():
            raise RuntimeError("Video decode failed. Check FFmpeg and its VP9 alpha decoder")


def distance(x, y):
    return statistics.mean(ImageStat.Stat(ImageChops.difference(x, y)).mean)


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("file", type=Path)
    p.add_argument("--alpha", action="store_true", help="Require visible and transparent regions")
    p.add_argument("--loop", action="store_true", help="Report seam and check infinite GIF repeat")
    p.add_argument("--audio", action="store_true", help="Require audio stream")
    p.add_argument("--frames", type=int, help="Expected decoded count")
    p.add_argument("--ffmpeg", default=os.getenv("FFMPEG", "ffmpeg"))
    p.add_argument("--ffprobe", default=os.getenv("FFPROBE", "ffprobe"))
    a = p.parse_args()
    a.file = a.file.resolve(strict=True)
    info = {"bytes": a.file.stat().st_size}
    diffs, errors = [], []
    first = last = None
    lo, hi, n, edge = 255, 0, 0, 0
    for n, frame in enumerate(decode(a, info), start=1):
        alpha = frame.getchannel("A")
        low, high = alpha.getextrema()
        lo, hi = min(lo, low), max(hi, high)
        bbox = alpha.point(lambda x: 255 if x > 32 else 0).getbbox()
        if bbox and (0 in bbox[:2] or bbox[2] == frame.width or bbox[3] == frame.height):
            edge += 1
        # Premultiplication suppresses colour noise in invisible pixels.
        sample = frame.convert("RGBa")
        sample.thumbnail((320, 320), Image.Resampling.BOX)
        sample = Image.merge("RGBA", sample.split())
        if last is None:
            first = sample
        else:
            diffs.append(distance(last, sample))
        last = sample
    if not n:
        p.error("No decoded frames")
    info.update(frames=n, alpha_range=[lo, hi])
    if info["seconds"] > 0:
        info["effective_fps"] = round(n / info["seconds"], 4)
    if a.alpha:
        info["frames_touching_edge"] = edge
        if lo == 255 or hi == 0:
            errors.append("Missing transparency or entirely invisible")
    if a.frames is not None and a.frames != n:
        errors.append("Unexpected frame count")
    if a.audio and not info["audio"]:
        errors.append("Missing audio stream")
    if diffs:
        info.update(median_delta=round(statistics.median(diffs), 4),
                    max_delta=round(max(diffs), 4), peak_frame=diffs.index(max(diffs)) + 1)
    if a.loop:
        if n < 2 or not any(diffs):
            errors.append("No visible motion at inspection scale")
        if info["codec"] in ("gif","webp") and info["repeat"] != 0:
            errors.append("Animation is not set to repeat indefinitely")
        seam = distance(last, first)
        info["seam_delta"] = round(seam, 4)
        if diffs:
            info["fraction_of_steps_smaller_than_seam"] = round(sum(d < seam for d in diffs)/len(diffs), 4)
    info["errors"] = errors
    print(json.dumps(info, indent=2))
    raise SystemExit(int(bool(errors)))


if __name__ == "__main__":
    main()

