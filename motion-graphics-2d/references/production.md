# Directing and building a 2D shot

## Make a visual decision before choosing effects

Identify the viewer, what must be noticed first, and the smallest important use. Extract the silhouette, distinctive proportions, palette roles, line weights, type and one gesture from the brief. Lock the recognition pose. In a brand reveal, decide what the object *does* to reveal the name. In an explainer, decide which relationship must become clear. In a loop, decide what can move while recognition stays immediate.

Test the opening, point of highest energy and resting pose at thumbnail scale. Squint at the contrast. If the background competes with the mark, remove marks from behind it or move detail toward the edges. A streak that looks good in isolation can destroy a letter counter. Check the rest pose without particles or glow.

## Construct the drawing

- Inventory raster, vector and type sources. Inspect actual paths, fill rules, gradients, group transforms, clipping units, font licences and transparency. Preserve approved anchors. For flattened art, build the moving geometry and clean backing it needs. Avoid dragging painted fragments across unfilled holes.
- Establish one design coordinate system. For each moving part define local origin, pivot, parent, draw order, allowed range, mask and neutral pose. Transform local points by translating the pivot to the origin, scaling and rotating there, then translating back. Apply the parent and camera once. For Canvas, use save, translate to pivot, rotate, scale, translate back, draw, restore.
- Attach strokes, shadows, highlights and masks to their owner. Bake a transformed clip into the same coordinate system as its fill or wrap them under a common parent. Verify the rest pose by overlaying the approved artwork. A dark halo on a white background often signals incorrect premultiplication or a baked matte.
- For characters, design extremes before in-betweens. The eyelid masks the iris, the mouth clips the teeth, and the ear follows its root while the tip trails. Preserve skull volume through turns by redrawing occluded contours. Use local compression for soft parts and rotation around joints for rigid parts. For a prop crossing the face, switch depth where the outlines actually meet.
- For Arabic, keep meaningful words together. Use a shaping-capable renderer with the intended font, direction and language. Inspect joining, diacritics, punctuation and mixed-direction numerals. Prefer revealing a shaped line with a mask. For individually animated glyphs keep shaped positions, ligatures and attached marks. Check a real raster proof against the exact requested wording. Use connected strokes or reading direction to motivate the reveal.

## Timing by intent

Plan each beat as a start, contact or peak, settle and readable hold. Set times in seconds, then sample at frame i divided by fps. Put related events on one clock. For a duration that does not map to a whole frame count, resolve the exact count and report the resulting duration. Render independently of wall time. A seek back to a frame must reproduce its geometry and particles.

| Intent | Motion treatment | Inspect |
|---|---|---|
| Athletic or mischievous | Brief anticipation, fast attack, controlled rebound, delayed detail | Stop effects before the name needs to be read |
| Premium or restrained | Longer acceleration and soft deceleration, little or no rebound | Keep baselines stable and glints inside the material |
| Friendly or elastic | Curved trajectory, compressed contact, small follow-through | Track volume and prevent moving pivots |
| Instructional | Keep a stable landmark, animate one dependency at a time | Verify the relation remains clear with sound off |

For a 6 s reveal one useful starting distribution is 0–1 s for a recognisable cue, 1–2 s to transform it, 2–3 s to assemble the title and 3–6 s for reading and a small response. Re-time for the brief. Avoid applying a six-second intro to a constantly visible icon. In a loop, periodic position also needs matching velocity at the join.

## Reusable motion functions

Copy the modules used into a local source directory. They have no package dependencies. The following computes a pose for a single reveal, including a locally looping accent.

```js
import { phase, progress, smooth, settle, glitchBands } from './motion.mjs'
import { blinkScales } from './blink.mjs'

export function pose(t, height) {
  const u = progress(t, 0.35, 0.55)
  const travel = settle(u, 0.06, 0.72)
  return {
    y: 72 * (1 - travel) + 3 * Math.sin(2 * Math.PI * phase(t, 3)),
    titleReveal: smooth(progress(t, 0.75, 0.48)),
    apertures: blinkScales(t, { first: 2.1, period: 4 }),
    bands: glitchBands(t, 0.68, 0.10, height, 0.018 * height, 27)
  }
}
```

Use only channels that suit the brief. The fitted blink returns three local Y scales. It can drive a group of marks, or use one channel to control a lid. `settle(u, peak, turn)` overshoots by the fraction `peak` and turns back at normalized time `turn`. A zero peak gives a smooth monotonic transition. Separate parent movement from local motion so the camera never changes the type baseline accidentally.

## Effect recipes

For a moving light, depth crossings or orbiting objects, use the [orbit guide](orbit.md) for projection, wake timing, clipped reflections and coverage tests.

**Graffiti and slash.** Draw a tapered path in the direction of the action. Use its advancing silhouette as a clip over the incoming state. Hide a geometry swap at maximum coverage. Restrict spray and halftone to low-priority space. Reuse a seeded distribution with stable birth times, sizes and velocities. Compare the last clean frame before the cut and first clean frame after it.

**Liquid.** Sample a smooth centreline densely. Move its controls along arcs and let the tail use earlier samples. The helper `ribbon(points, widthAt, fraction)` takes an array of [x,y] samples, a full width function over the visible span and a revealed arc-length fraction. It returns a polygon. Fill it as a closed path. For a pointed end try `u => 24 * Math.sin(Math.PI * u) ** 0.65`. Split at depth crossings into back and front segments with matched edge widths. Tight bends need narrower widths or a smoother path to prevent folds. Let droplets inherit tangent velocity at separation.

**Glitch.** Render a clean source once per frame. For each returned band, blit the source rectangle (0,y,width,h) horizontally by dx on the output. Fill or wrap exposed edges deliberately. Keep the clean image immutable. Use the burst to punctuate a change of state and recover a clean pose immediately afterwards. In a repeating asset schedule it away from the seam unless the event itself wraps.

**Typography and light.** Pin a word or phrase to its settled baseline. Animate its mask, shadow and counters coherently. Clip moving highlights to the surface. If the logo needs outline contrast, solve that before adding bloom. For small screens move the background less than the type.

**Audio.** Mark the visible contact, align its attack in samples using round(seconds × sample rate), then lead in with the swish. Give different actions distinct timbres and leave room between them. For a stagger compute all offsets from the original event. Check headroom, tails, onset sync after AAC encoding and audibility on small speakers. An audio stream alone proves neither content nor synchronization. Keep silent loops silent unless sound is requested.
