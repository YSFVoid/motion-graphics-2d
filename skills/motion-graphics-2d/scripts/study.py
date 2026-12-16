"""Measure and gate a short reference or render. Run with --help for thresholds."""
import argparse
from fractions import Fraction
import json
import math
import os
from pathlib import Path
import statistics
import subprocess
import sys

import numpy as np
from PIL import Image, ImageDraw

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))
from inspect_motion import decode


def times(args, info, count):
    if info["codec"] in ("gif","webp"):
        with Image.open(args.file) as im:
            delays = []
            for i in range(count):
                im.seek(i)
                im.load()
                delays.append(im.info.get("duration", 0) / 1000)
            return [0., *np.cumsum(delays).tolist()[:-1]]
    command = [args.ffprobe, "-v", "error", "-select_streams", "v:0", "-show_frames",
               "-show_entries", "frame=best_effort_timestamp_time", "-of", "json", str(args.file)]
    frames = json.loads(subprocess.check_output(command))["frames"]
    if len(frames) == count and all("best_effort_timestamp_time" in f for f in frames):
        start = float(frames[0]["best_effort_timestamp_time"])
        return [float(f["best_effort_timestamp_time"]) - start for f in frames]
    info["timing_estimated"] = True
    return [i / float(Fraction(info["fps"])) for i in range(count)]


def sound(args):
    cmd = [args.ffmpeg, "-v", "error", "-nostdin", "-i", str(args.file), "-vn", "-ac", "1",
           "-ar", "16000", "-f", "f32le", "pipe:1"]
    pcm = np.frombuffer(subprocess.check_output(cmd), dtype="<f4")
    if not len(pcm):
        return {"peak": 0, "onsets": []}
    rms = np.sqrt(np.mean(np.pad(pcm, (0, -len(pcm) % 160)).reshape(-1, 160)**2, axis=1))
    rise = np.maximum(0, np.diff(rms, prepend=0))
    hits = []
    for i in np.argsort(-rise):
        if rise[i] <= max(.002, rise.max() * .15) or len(hits) >= 32:
            break
        if all(abs(i - j) >= 7 for j in hits):
            hits.append(int(i))
    return {"peak": float(np.max(np.abs(pcm))), "seconds": len(pcm) / 16000,
            "onsets": [i / 100 for i in sorted(hits)]}


def matte_peak(frame, polygon):
    """Maximum decoded luma inside an opaque polygon in full-frame coordinates."""
    if not isinstance(polygon, list) or not 3 <= len(polygon) <= 2048:
        raise ValueError("Expected 3 to 2048 vertices")
    for p in polygon:
        if (not isinstance(p, list) or len(p)!=2 or
                not all(type(n) in (int,float) and math.isfinite(n) for n in p)
                or not 0 <= p[0] < frame.width or not 0 <= p[1] < frame.height):
            raise ValueError("Invalid tracked vertex or polygon outside frame")
    pts=[tuple(p) for p in polygon]
    area=sum(a[0]*b[1]-b[0]*a[1] for a,b in zip(pts,pts[1:]+pts[:1]))
    if abs(area)<2:
        raise ValueError("Degenerate tracking mask")
    mask=Image.new("1",frame.size)
    ImageDraw.Draw(mask).polygon(pts,fill=1)
    box=mask.getbbox()
    inside=np.asarray(mask.crop(box))
    region=frame.crop(box)
    if np.min(np.asarray(region.getchannel("A"))[inside])!=255:
        raise ValueError("Protected region must be opaque")
    return int(np.max(np.asarray(region.convert("L"))[inside]))


def analyze(args):
    info, samples, errors = {}, [], []
    tracked = json.loads(args.matte.read_text(encoding="utf-8-sig")) if args.matte else None
    if args.matte and (not isinstance(tracked,list) or not tracked):
        raise ValueError("Provide one polygon for every decoded frame")
    first = last = None
    for i, im in enumerate(decode(args, info)):
        if tracked:
            if i>=len(tracked):
                raise ValueError("Missing tracking polygon")
            luma=matte_peak(im,tracked[i])
        if args.roi:
            x, y, w, h = args.roi
            if min(x, y) < 0 or min(w, h) <= 0 or x+w > im.width or y+h > im.height:
                raise ValueError("ROI outside frame")
            im = im.crop((x,y,x+w,y+h))
        rgba = np.asarray(im)
        alpha = rgba[:,:,3]
        if args.key:
            selected = np.max(np.abs(rgba[:,:,:3].astype(np.int16) - args.key), axis=2) <= args.tolerance
            mask = selected & (alpha > 32)
        else:
            mask = alpha > 32
        mass = int(mask.sum())
        center = None
        if mass:
            center = [float(mask.sum(axis=axis) @ np.arange(n) / mass)
                      for axis, n in enumerate(im.size)]
        edge = bool(mask[0].any() or mask[-1].any() or mask[:,0].any() or mask[:,-1].any())
        thumb = im.convert("RGBa")
        thumb.thumbnail((240, 240), Image.Resampling.BOX)
        frame = np.asarray(thumb).astype(np.int16)
        delta = 0 if last is None else float(np.abs(frame-last).mean())
        if first is None:
            first = frame
        last = frame
        samples.append(dict(frame=i, delta=round(delta,5), center=center, area=mass, edge=edge,
                            alpha=[int(alpha.min()),int(alpha.max())]))
        if tracked:
            samples[-1]["matte_peak"]=luma
    if tracked:
        if len(samples)!=len(tracked):
            raise ValueError("Unused tracking polygons")
        info["matte_peak"]=max(s["matte_peak"] for s in samples)
        info["matte_failures"]=sum(s["matte_peak"]>args.max_luma for s in samples)
        if info["matte_failures"]:
            errors.append("Protected area exceeds luma ceiling")
    if not samples:
        raise ValueError("No frames")
    pts = times(args, info, len(samples))
    for s,t in zip(samples, pts):
        s["seconds"] = round(t,6)
    steps = [s["delta"] for s in samples[1:]]
    seam = float(np.abs(last-first).mean())
    peak = max(samples, key=lambda s:s["delta"])
    info.update(frames=len(samples), seam=round(seam,5), peak_frame=peak["frame"],
                peak_seconds=peak["seconds"], median_step=statistics.median(steps) if steps else 0,
                edges=sum(s["edge"] for s in samples), missing=sum(not s["area"] for s in samples))
    if steps:
        info["seam_neighbors"]=steps[-2:]+[round(seam,5)]+steps[:2]
        info["p95_step"]=round(float(np.percentile(steps,95)),5)
        info["held_steps"]=sum(v<.002 for v in steps)
    if info["audio"]:
        info["sound"] = sound(args)
    if args.audio and info.get("sound",{}).get("peak",0) < .0001:
        errors.append("Missing or silent audio")
    if args.frames is not None and len(samples) != args.frames:
        errors.append("Frame count mismatch")
    if args.seconds is not None and abs(args.seconds-info["seconds"]) > args.slack:
        errors.append("Duration mismatch")
    if args.max_seam is not None and seam > args.max_seam:
        errors.append("Excess seam delta")
    if args.clear_edges and info["edges"]:
        errors.append("Mask touches frame edge")
    if args.visible and info["missing"]:
        errors.append("Mask disappears")
    if args.moving and not any(steps):
        errors.append("Static sequence")
    if args.alpha and (min(s["alpha"][0] for s in samples)==255 or max(s["alpha"][1] for s in samples)==0):
        errors.append("No usable alpha")
    if args.max_bytes is not None and args.file.stat().st_size > args.max_bytes:
        errors.append("Byte budget exceeded")
    if args.protect and any(s["area"] for s in samples):
        errors.append("Forbidden colour in protected region")
    return {"summary":info,"errors":errors,"samples":samples}


def overlay(args, report):
    # Diagnostic movie uses the reference PTS for its graph and the average rate for playback.
    info, samples = report["summary"], report["samples"]
    fps = len(samples)/info["seconds"]
    cmd = [args.ffmpeg, "-nostdin", "-v", "error", "-n", "-f", "rawvideo", "-pix_fmt", "rgb24",
           "-s", "800x540", "-r", str(fps), "-i", "pipe:0", "-c:v", "libx264", "-pix_fmt", "yuv420p", str(args.overlay)]
    top = max(.01,max(s["delta"] for s in samples))
    chart = [(40+720*s["seconds"]/info["seconds"],510-65*s["delta"]/top) for s in samples]
    with subprocess.Popen(cmd, stdin=subprocess.PIPE) as proc:
        try:
            for s, frame, (x,y) in zip(samples,decode(args,{}),chart,strict=True):
                canvas = Image.new("RGB",(800,540),"#171b1d")
                scale = min(760/frame.width,380/frame.height)
                tile = frame.resize((round(frame.width*scale),round(frame.height*scale)))
                left, upper = (800-tile.width)//2,(400-tile.height)//2
                canvas.paste(tile,(left,upper),tile)
                pen = ImageDraw.Draw(canvas)
                if s["center"]:
                    ox,oy = args.roi[:2] if args.roi else [0,0]
                    cx,cy = s["center"]
                    a,b = left+(cx+ox)*scale,upper+(cy+oy)*scale
                    pen.ellipse((a-9,b-9,a+9,b+9),outline="#00ede2",width=2)
                pen.text((40,409),f'{s["seconds"]:.3f} s    /    frame {s["frame"]}    /    delta {s["delta"]:.3f}    /    mask {s["area"]} px',fill="white")
                pen.text((610,409),"EDGE" if s["edge"] else "CLEAR" if s["area"] else "EMPTY",fill="#ffa25a")
                pen.line(chart,fill="#849291",width=2)
                pen.line((x,439,x,517),fill="#ff6939",width=2)
                pen.ellipse((x-4,y-4,x+4,y+4),fill="#ff6939")
                proc.stdin.write(canvas.tobytes())
        finally:
            proc.stdin.close()
        if proc.wait():
            raise RuntimeError("Could not render diagnostic clip")


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("file",type=Path)
    p.add_argument("--matte",type=Path,help="JSON array of full-frame polygons, one per decoded frame")
    p.add_argument("--max-luma",type=int,help="Maximum 8-bit luma in opaque tracked area")
    p.add_argument("--roi",nargs=4,type=int,metavar=("X","Y","W","H"))
    p.add_argument("--key",nargs=3,type=int,metavar=("R","G","B"))
    p.add_argument("--tolerance",type=int,default=32)
    for name in ("audio","alpha","moving","visible","clear-edges","protect"):
        p.add_argument("--"+name,action="store_true")
    for name in ("frames","max-bytes"):
        p.add_argument("--"+name,type=int)
    for name in ("seconds","max-seam"):
        p.add_argument("--"+name,type=float)
    p.add_argument("--slack",type=float,default=.05)
    p.add_argument("--overlay",type=Path)
    p.add_argument("--json",type=Path)
    p.add_argument("--ffmpeg",default=os.getenv("FFMPEG","ffmpeg"))
    p.add_argument("--ffprobe",default=os.getenv("FFPROBE","ffprobe"))
    a=p.parse_args()
    a.file=a.file.resolve(strict=True)
    if bool(a.matte)!=(a.max_luma is not None) or (a.matte and not 0<=a.max_luma<=255):
        p.error("Use --matte together with --max-luma 0 to 255")
    if a.protect and not (a.key and a.roi):
        p.error("Use --protect with --roi and a forbidden --key")
    if any(v is not None and (not math.isfinite(v) or v<0) for v in (a.seconds,a.slack,a.max_seam,a.frames,a.max_bytes)):
        p.error("Expected nonnegative finite thresholds")
    if not all(0<=v<=255 for v in [a.tolerance,*(a.key or [])]):
        p.error("Invalid colour range")
    if any(path and path.exists() for path in (a.json,a.overlay)) or (a.json and a.overlay and a.json.resolve()==a.overlay.resolve()):
        p.error("Use fresh output paths")
    try:
        result=analyze(a)
    except ValueError as error:
        p.error(str(error))
    if a.json:
        with a.json.open("x",encoding="utf8") as out:
            json.dump(result,out,indent=2,allow_nan=False)
    if a.overlay:
        overlay(a,result)
    print(json.dumps({k:v for k,v in result.items() if k!="samples"},indent=2))
    raise SystemExit(int(bool(result["errors"])))


if __name__=="__main__":
    main()
