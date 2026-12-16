# A perched bird, a windblown cloak and a moving light

Use this when a secondary character leaves a resting place, cloth needs a believable anchor, or a backlight must respect a silhouette. For an abstract satellite or a rigid logo element, the [orbit guide](orbit.md) may be enough.

![A raven circles a copper arch while the fabric follows a fixed clasp](wanderer-demo.webp)

## What the VØX project established

The approved Wanderer kept an empty black hood. A bright spot in that opening read as an eye, even for a few frames. The raven initially crossed it and a rising moon showed through a fading portrait in the intro. Moving the bird behind the cloth and revealing the assembled scene from black kept the opening empty. For a different brief, identify what must stay readable or untouched first. Get the silhouette and material breaks from the approved art.

These are settings from the final five-second VØX loops, in design units. The helpers preserve the position tracks and timing. The vector bird, cloth geometry, highlights and arch in this example are adjustable interpretations.

| Cue | Avatar | Profile | Server |
|---|---|---|---|
| Canvas | 1024 × 1024 | 1500 × 600 | 1500 × 843.75, exported at 1600 × 900 |
| Body centre before breathing | 512, 480 | 1097, 299 | 1097, 398 |
| Perch | 195, 751 | 897, 439 | 855, 558 |
| Front to rear | 2.19–2.41 s | 2.67–2.88 s | 2.67–2.88 s |
| Rear to front | 3.83–4.04 s | 3.93–4.13 s | 3.93–4.13 s |

**Flight.** The wings start spreading at 0.49 s, before the feet leave at 0.55 s. Reach full span at 0.78 s. Begin folding at 3.94 s, close at 4.34 s and land at 4.35 s. Rest through the seam. At five seconds the reference beats at 3.27 Hz with a 0.41 radian offset between wings. The elbow leads the wrist and the primaries fan out. Hide the reset of the noninteger beat count inside the folded pose. For continuous flight use an integer number of visible beats and periodic banking.

**Cloth.** The original engraved portrait remained intact. Its group bobbed 7 units and rocked 0.012 radian, with a 4.8% push during the pass. Its six added folds streamed from beside the clasp. Each successive fold lagged 0.51 radian through two wind cycles. The same displacement grew from zero at the pin to 1.6 times the wave at the middle and six times at the tip. Place the cloth under the clasp in its local frame. Make the free end lighter and keep the collar stable. For a wide cape, move the hem and seam paths separately and paint backing for every exposed gap.

**Light.** Put the engraved disc, clouds, two opposed lights and rising cinders behind the silhouette. The disc grew by up to 9% while the body pushed in. A short arc behind each source fell off quadratically over about 0.95 radian. The clasp flashed twice with a narrow cosine pulse. On new art, use the material and wind direction to decide which highlights belong. Reduce the halo before it competes with lettering. Seed texture once, wrap particle ages individually and fade at birth and death.

## Reuse the motion

Copy [flight.mjs](../scripts/flight.mjs), [drapery.mjs](../scripts/drapery.mjs), [orbit.mjs](../scripts/orbit.mjs), [orbit-light.mjs](../scripts/orbit-light.mjs) and [motion.mjs](../scripts/motion.mjs) together. This example uses a square Canvas 2D context, with no imported artwork. Render frames at absolute times from zero up to, but excluding, the duration.

```js
import { wandererFlight, flightLayers, raven } from './flight.mjs'
import { folds, drawFolds, halo, claspLight, embers } from './drapery.mjs'

const track = wandererFlight('avatar')
const dark = '#090e19', gold = '#efc68d'
function arch(g, w, top, base) {
  g.beginPath()
  g.moveTo(512-w,base)
  g.lineTo(512-w,top+1.33*w)
  g.quadraticCurveTo(512-w,top+.55*w,512,top)
  g.quadraticCurveTo(512+w,top+.55*w,512+w,top+1.33*w)
  g.lineTo(512+w,base)
  g.closePath()
}
export function drawFrame(g, size, t) {
  const p = track.pose(t), a = p.phase*2*Math.PI
  g.save()
  g.scale(size/1240,size/1240)
  g.translate(108,108)
  g.fillStyle=dark
  g.fillRect(-108,-108,1240,1240)
  halo(g,t,512,507,493-12*Math.cos(a),{disc:'#8c2926',ring:'#874132',light:gold})
  embers(g,t,1120,1060,{count:86,color:gold})
  function tower(c) {
    for (let i=0;i<11;i++) {
      arch(c,254-9*i,112+13*i,860)
      c.fillStyle=i%2 ? '#584034' : dark
      c.fill()
      c.strokeStyle=i%3 ? '#986448' : gold
      c.lineWidth=i%3 ? 2 : 6
      c.stroke()
    }
    for (const side of [-1,1]) {
      c.fillStyle=gold
      c.fillRect(512+side*209-67,465,134,10)
      for (let i=0;i<4;i++) c.fillRect(512+side*209-52,485+i*9,104,3)
    }
    c.fillStyle=dark
    c.fillRect(-108,752,1240,380)
    for (let j=0;j<9;j++) {
      const w=230+j*33, y=752+31*j
      c.fillStyle=dark
      c.fillRect(512-w,y,2*w,39)
      c.fillStyle=j%3 ? '#976340' : gold
      c.fillRect(512-w,y,2*w,3)
    }
    c.fillStyle=gold
    c.fillRect(159,777,78,6)
    c.fillRect(170,785,56,4)
    c.fillStyle='#794733'
    for (let i=0;i<5;i++) c.fillRect(177+i*10,791,4,96)
    c.translate(512,748+6*Math.sin(a))
    c.rotate(.022*Math.sin(a))
    drawFolds(c,folds(t,{reach:-705,drop:186,amplitude:17,gap:12}),
      {colors:['#b22e29','#421320'],edge:'#fc905a',width:2.5})
    c.beginPath(); c.arc(0,0,30,0,2*Math.PI)
    c.fillStyle=dark; c.fill(); c.strokeStyle=gold; c.lineWidth=6; c.stroke()
    c.rotate(Math.PI/4); c.fillStyle=gold; c.fillRect(-11,-11,22,22)
    claspLight(c,t,0,-26,{radius:41})
  }
  flightLayers(g,p,tower,{
    bird(c,b) { raven(c,b,{edge:gold,feathers:10}) },
    protect(c) {
      arch(c,152,262,692)
      c.fillStyle=dark; c.fill()
    }
  })
  g.restore()
}
```

### Adapt the performance

- For a new path, give `createFlight(track, options)` a closed `createOrbit` track. Set `spread`, `turns` and `rear` as four fractions of the cycle for start, full, release and end. Use `null` for no turn or no rear pass. Choose the fractions from actual silhouette crossings. The path's z controls scale independently. A negative z alone cannot tell you whether the bird crosses a face or a letter.
- For a new species, replace the bird callback. The pose carries world x, y, roll, size and facing from +1 (left) to −1 (right). Near and far elbow and tip pairs are local. Draw the far wing, foreshortened torso and head, then the near wing. Scale the wing spread by lift. Keep the torso readable through a turn. If a perch moves, offset the bird by the perch displacement weighted by the resting pose, including first and last frames.
- For a matte, the subject must occlude the rear pass. The example repaints a smaller arch after the front pass. On a moving subject repeat its exact transform for the protected region. Keep a hole transparent by clearing it on an isolated layer. Use a hard depth switch while the silhouettes are disjoint if a translucent bird doubles at the crossover.
- For a different duration, pass seconds to `wandererFlight(layout, seconds)` and the same duration to folds, halo, claspLight and embers. The reference flight preserves beat count when retimed. Adjust beats for large speed changes. Use negative halo turns to reverse direction. Set disc to null to supply a texture. Draw folds with a signed reach, a local pin and the palette of the garment.

## Apply the lessons across a pack

**Profile and server.** Recompose around the wordmark, redrawing the path when the aspect ratio changes. Check spread wings and tips at actual circular clipping and 32–64 pixels. The reference presets can bleed beyond a crop. A rigid hull audit misses a flapping wing. Inspect rendered silhouettes at the widest stroke, both crossovers and landing.

**Reaction set.** An empty hood can nod or shake. Give each action a distinct external rhythm, such as pulsing voice bars, a lifting lock or a double heart beat. Leave room around the badge and check every frame of the decoded GIF and APNG. Use alpha bounds and composite over two contrasting backgrounds. Transparent palette entries can contain bright RGB values.

**Intro and sound.** The 7.2 s ident used a shoulder departure, an accelerating diagonal wipe, staggered letters, a cut through the Ø at 4.13 s and a held line of text. Time air strokes to wing downbeats and a short transient to the defining cut. Let the tail decay before the end. Give silent loops and overlays their own timeline. Test the overlay against its intended background.

**Language and QA.** Keep translated headers separate from textless command illustrations. Shape Arabic in a supporting font and inspect joins, marks and the longest line. Check the protected area through all decoded frames. For a dark hood compare interior luminance with its resting baseline, allowing for compression. Move the mask with the character and exclude the lit rim. For a logo or patterned region compare against a clean tracking plate. Review the [delivery checks](delivery.md) before packaging.
