# Rendering and delivery

## Build a profile for each requested use

| Use | Layout and timing | Test |
|---|---|---|
| Logo reveal | Start with a cue, uncover the mark, resolve the name, hold. A shot can end fully visible. | Can the viewer read it once at full speed? Does the last frame work as a still? |
| Overlay | Decide entry, sustained visibility, exit and empty frames. Use straight alpha at the PNG boundary. | Decode alpha. Composite over black, white and a busy plate. Check bright edge fringes and shadows. |
| Avatar or server icon | Keep a familiar silhouette present throughout. Recompose around a circle. Use a small idle motion plus a recognisable gesture. | Inspect at 32, 64 and target pixels with circular clipping. Test maximum squash, tilt, props and particles. |
| Banner or header | Separate centre and sides. Reposition details for each aspect ratio and any platform overlays. | Test desktop and mobile crops. Preserve clear space behind Arabic lettering. |
| Emoji or sticker | Share one rig with named expression poses. Give each reaction a distinct action, e.g. falling tears, rising sleep marks, beating hearts. | Review a contact sheet at chat size. Check bounds of every frame. Inspect transparency after palette conversion. |

Treat example dimensions as design references. Confirm current platform limits from official material when compatibility matters, or state which limits remain unverified. Follow the user's requested platform and package size. When a file is too large, simplify temporal noise and invisible detail first, then test palette, frame rate and dimensions against legibility.

## Loop assembly

For moving elements that orbit the logo, check the [swept outline and light passes](orbit.md) separately for each crop. The video inspector uses FFmpeg’s output option "-fps_mode passthrough" so it can count decoded frames on modern builds, including FFmpeg 9.

Render frames 0 through N−1 at times i/fps, with T=N/fps. Sample the mathematical pose at T for comparison only. Every repeating channel should return to its start with matching velocity. Use integer cycle counts for periodic motion. Evaluate particle ages modulo the cycle and include prior-cycle births where needed. Watch two or three joins. A duplicated endpoint creates a pause. A one-shot intro may intentionally have a very large last-to-first change.

## Helper commands

Use Python 3.10+ with Pillow, and FFmpeg with the required encoders and filters. FFprobe is needed for video inspection. The JS modules require a modern ES module runtime. Reuse an existing suitable environment. Check executables with their version and feature lists. If absent from PATH, pass an absolute path via `--ffmpeg` and `--ffprobe` or set process-local `FFMPEG` and `FFPROBE`. A local Remotion compositor installation may provide both binaries. Use a trusted build. Use the host renderer for formats or frame rates the helper does not cover.

Examples assume a shell variable `$skill` holding the absolute skill folder, with the working directory set to the project. Each input is a dedicated sequence of 6-digit PNG names starting at 000000.png. Maintain a constant size and colour mode. Separate proof, transparent and composited frames. Use a new filename for each revision.

```sh
python "$skill/scripts/encode.py" frames/rgb out/reveal.mp4 --fps 60 --audio sound/mix.wav
python "$skill/scripts/inspect_motion.py" out/reveal.mp4 --frames 360 --audio

python "$skill/scripts/encode.py" frames/transparent out/entry.webm --fps 50 --alpha
python "$skill/scripts/inspect_motion.py" out/entry.webm --frames 200 --alpha

python "$skill/scripts/encode.py" frames/avatar out/avatar.gif --fps 25 --loop
python "$skill/scripts/inspect_motion.py" out/avatar.gif --frames 100 --loop
```

Replace example counts and rates with the actual profile. MP4 uses H.264 4:2:0. WebM uses VP9. Both need even dimensions in this helper. The optional MP4 audio track is padded with silence or trimmed to match the picture, so prepare the intended decay first. GIF uses one optimized palette, supports rates with integer centisecond delays, and accepts `--alpha` for a hard transparency threshold. Avoid GIF for translucent shadows when a continuous-alpha format is available. GIF `--loop` requests indefinite playback. Video looping is a player setting. For APNG or other formats, verify the host encoder supports them and decode the exact exported format separately.

## Read the evidence

- Inspect the finished file, not just a source preview. The helper reports decoded count, size, duration, audio stream presence, alpha extrema, visible changes and optional loop statistics. It exits nonzero on failed requested checks. Compare measured duration, dimensions, fps, bytes and loop flag to the brief. Examine GIF delays and the first and last poses. Verify audio levels or listen separately.
- The image difference uses premultiplied RGBA thumbnails up to 320 px. It differs from the full-resolution RGB case study. A seam near the top of the change distribution warrants a local check. Inspect the last two and first two poses side by side, and compare their direction of travel. A motionless loop can score a perfect seam.
- A transparent asset touching the frame boundary can be deliberate. Inspect flagged edges for clipped props, glows and lettering. A VP9 alpha tag can survive a decoder that ignores transparency. The helper selects libvpx-vp9 on decode. Missing decoder support leaves alpha unverified.
- For a pack, confirm every requested file opens, all local preview links resolve and filenames identify role and variant. Keep renders separate from editable source. Bundle only required dependencies, fonts with redistribution rights and asset references. Re-run a representative render from a clean folder.
