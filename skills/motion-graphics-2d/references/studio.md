# Motion Studio 2.2.0

Use the [local MCP tools](mcp.md) for programmatic preview, export and review. Projects from 2.0 and 2.1 open in this version.

Open the [offline playground](playground.html) and choose **Open project** to load [Night watch](night-watch.json). Press Play and enable sound. Watch the raven cross the eclipse, the wind catch the fabric and the clasp respond to the score. Step through the crossing with the arrow keys. In Camera, switch to a square frame and try the circular preview. Check the silhouette at 40 px.

![Six animated scenes, from Night watch to Ink title](nocturne.webp)

## Choose a starting point

The [Nocturne scenes](../scripts/nocturne.mjs) use original drawings. Night watch layers a jointed bird, folds, a light pass and a protected hood. Red migration offsets a flock against moving hills. Silk current traces the wind with streamers. Signal bloom follows audio energy. Tide passage previews a chosen transition between day and night. Ink title reveals a caption in reading order. For a commissioned character, adapt the rig and supply the approved art.

Use **Performance** for 16 ways to move one mark, **Transition** for 14 cuts, **Effects** for 10 seeded systems and **Studies** for six examples of rigging, cloth, parallax, type, audio and shot timing. Search across groups. Load a still PNG, JPEG or WebP to work with a logo. Transparent, closely cropped artwork works best. Illustrated studies have their own art.

![Nine studies including parallax, wind, Arabic typography and sound response](studio.webp)

## Edit and compare

1. Activate **Compare in sync** and select B. Both scenes share the camera, timeline, overlay, artwork and sound. Swap them to export B. Try the same shot with and without an overlay, checking the subject at the strongest pulse.
2. Pick 2–10 whole seconds and 24, 25, 30, 50 or 60 fps. Drag the diamonds or focus one and use the arrow keys. Keep markers 5% apart. The [project module](../scripts/project.mjs) maps the edited cuts to 25%, 45% and 80% of the source timeline. Speed changes preview only.
3. Load a local sound up to 16 MB. The first four seconds are mixed to mono, resampled at 16 kHz and padded if short. Timing changes also change pitch. Use the original song and a separate mix for pitch-critical work. Saved JSON includes the sound samples. Switch back to the score before sharing if needed.
4. Save the project. The file records A and B settings and the artwork filename. Keep the original image and load it again after reopening on another machine. Older 2.0.0 projects default to four seconds at 30 fps.
5. In **Review**, scan the loop, then inspect the join and the largest changes by eye. Held exposures can be intentional. Use **Open analysis** for a JSON report from study.py. The canvas scan measures the preview before encoding.

## Export and verify

Frame PNG, [animated WebP](../scripts/webp.mjs) and real-time WebM use scene A. The circle is a preview mask only. Animated WebP is silent and uses millisecond frame durations. WebM is silent and can drop frames under load. Keep the tab visible. WAV saves the retimed score separately.

For MP4 with audio, run the [renderer](../scripts/render.mjs) from a project with Node, @napi-rs/canvas and FFmpeg available. For the following example run in the skill directory with those dependencies available. Save the Night watch face mask track from Review as matte.json for the same settings. Choose fresh output filenames.

```sh
node scripts/render.mjs references/night-watch.json watch.mp4
python scripts/study.py watch.mp4 --frames 180 --seconds 6 --audio --moving --matte matte.json --max-luma 9 --json report.json
```

For a custom logo append its path after the MP4 path. Fonts and antialiasing may vary by renderer. The automatic track follows a polygon inside the hood. Check its edges separately. For another rig, supply one polygon per decoded frame as an array of arrays of [x,y] vertices in full-resolution pixels. Regenerate after changing timing, crop or camera. An invalid or transparent region fails the check. Set the luma ceiling for the actual brief.

Rebuild a fresh standalone file with `node scripts/playground.mjs studio.html`. The [builder](../scripts/playground.mjs) embeds local modules into the [interface](../scripts/studio.html). Run the [portable checks](../scripts/verify.mjs) with `node scripts/verify.mjs`.

## Adapt the code

The [52 live examples](../scripts/atelier.mjs) use the same drawing API in Canvas and Node. Copy the needed modules and their local imports into the project. Work on a cleared surface. Supply seconds to drawScene and normalized progress to lower-level masks. One direct comparison follows.

```js
import { drawScene } from './atelier.mjs'

export function proof(ctx,t) {
  for (const [i,id] of ['elastic','magnetic'].entries()) {
    ctx.save()
    ctx.translate(i*240,0)
    drawScene(ctx,240,270,t,{group:'Performance',id,amount:.82,ease:'smooth'})
    ctx.restore()
  }
}
```

### Direct and animate

- **Storyboard.** In [direction.mjs](../scripts/direction.mjs), give storyboard an ordered array of beats with unique id, seconds, optional ease and cues. Keep cues local to the beat. Read the flattened cues for sound. Use at(t,false) for a held ending. The sample board stages rise, unfolding, a readable hold and a return. Choose one lead movement per beat.
- **Motion styles.** [perform.mjs](../scripts/perform.mjs) exposes performances and motionPose. For custom work pass a centred painter to perform. Leave bleed in size for rotated tips. Elastic changes arrival and recoil, magnetic pauses at fixed detents, organic follows an arc. Particle morph scatters and reassembles painted cells. Hand-drawn and stop-motion simulate held exposures. Replace the cells with matched points or redrawn poses for bespoke shape changes. For exact curve comparison use [timing studies](motion-styles.md). Several performances impose their own stops, so easing alone will not change every trajectory.
- **Transitions.** [cuts.mjs](../scripts/cuts.mjs) accepts two complete centred scene painters and a fraction from zero to one. Match-cut needs an aligned feature on both sides. Shape-morph interpolates a mask. For custom contours, match vertex count, winding and a starting landmark before calling morph. Use occlusion when the identity must change under cover. Continuous-loop is a blend and requires matched motion at the cut.
- **Character.** [rig.mjs](../scripts/rig.mjs) evaluates parent-first bones in radians. Bind vertices with xy and a weights object keyed by bone name, then skin the same vertices at each pose. Use reach for planted feet and hands, choose the bend sign once and check clamped. The portrait function exposes head, hair, gaze, eyelid and expression. In faceless mode face is null. Keep the hood interior black with its own final foreground matte and test that region after compression. See [wing rig and drapery](wanderer.md).
- **Physics.** [dynamics.mjs](../scripts/dynamics.mjs) provides an analytic step spring, wind, flock and a fixed-step Verlet lattice. Use 1/120 s steps independent of delivery fps. Two points make a pendulum, one column a rope, multiple columns fabric. Braces and lower softness stiffen a deformable patch. Pin indices are row-major. Supply circular colliders as [x,y,r]. The solver is approximate. Check constraint drift after contact. Warm up, cache snapshots and verify wrap velocity as well as position. The flag study interpolates the last cached step back to its first pose.
- **Camera.** Use project and compose from direction.mjs with positive depth toward the camera. Keep the lens beyond the nearest plane plus dolly. Set focus to subject depth, apply small aperture blur to separated planes and move the foreground enough to read parallax. Use shake only around a motivated contact. For shutter, render each complete opaque sample to its own backing canvas and composite it with one drawImage call. Keep text outside the blur pass.
- **VFX.** [effects.mjs](../scripts/effects.mjs) has ten seeded emitters. Reuse the same time, seed and count for back and front passes around the subject. Replace the palette and radius to suit the shot. Change particle trajectories before increasing density. Check contrast at burst peak.
- **Type.** [type-sound.mjs](../scripts/type-sound.mjs) shapes a full single line and animates space-separated masks. Set the intended font first. Use rtl for Arabic. Keep mixed-direction numerals or bilingual copy in separately positioned runs. Test the actual font's joins and dots in the exported clip. The sliced kinetic-type performance is a graphic effect for a mark, separate from word shaping.
- **Audio.** score synthesizes mono bell, hit and air cues. Use wave for PCM16 WAV. For source-driven motion feed mono Float32 PCM and its sample rate into envelope. Map its at(t) output to a bounded property. The sound-rings example reacts to the synthesized waveform. The RMS follower measures energy, not tempo or pitch.

## Study and quality control

Compare the [paper crane with its original score](crane.mp4) and [animated measurement overlay](crane-qa.mp4). The 512 × 512 render contains 120 frames in four seconds. The dark silhouette stayed clear of the frame boundary in this sample. The cyan circle tracks the colour centroid.

Run [study.py](../scripts/study.py) on short video clips, animated WebP files or GIFs with Python 3.10+, Pillow, NumPy, FFmpeg and FFprobe. Use the sibling [decoder](../scripts/inspect_motion.py) for additional GIF repeat, cadence and VP9 alpha checks. Set FFMPEG and FFPROBE if needed.

```sh
python scripts/study.py reference.mp4 --key 23 42 48 --tolerance 32 --json motion.json --overlay measured.mp4
python scripts/study.py proof.mp4 --frames 120 --seconds 4 --audio --moving --key 23 42 48 --visible --clear-edges --max-seam 2
python scripts/study.py hood.mp4 --roi 230 190 42 55 --key 255 40 30 --tolerance 45 --protect
```

Use the first command to animate a measured mask centroid and cursor over frame differences. Use a fresh filename for each output. The diagnostic movie plays at the average rate without sound. The JSON preserves presentation timestamps when available. Mask area and centroid are full-resolution pixel measurements relative to the optional ROI. RGB distance uses the largest channel difference. Without a colour key, the mask includes all pixels with alpha above 32. On an opaque reference that is the whole frame. A key shared by multiple objects yields their combined centroid. Sound onsets are estimates from 10 ms mono RMS rises. These diagnostics cannot recover the original rig or easing.

The second command is a sample gate for **paper-crane** only. Choose target-specific limits. Frame differences and the wrap score use a premultiplied thumbnail and mean channel distance on a 0–255 scale. Test fast crossings visually even when the score is low. Use --max-bytes for a delivery budget, --alpha for transparent work, and --slack to set duration tolerance in seconds. Nonzero status means a requested check or the analysis itself failed.

The last command rejects a forbidden colour inside an example rectangle. Set the actual ROI and key from the render. This test alone cannot establish an empty face. Review the whole moving matte, especially its boundaries, including after compression.
