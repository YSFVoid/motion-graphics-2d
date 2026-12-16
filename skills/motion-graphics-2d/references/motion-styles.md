# Motion styles on fixed artwork

When the request is "new motion styles", "بدّل الحركة" or "نفس التصميم بحركات مختلفة", keep the approved drawing, crop, type, material, colours, lighting baseline and scale. Anchor comparisons on a single rest frame. If the user asks for a new look as well, settle the [visual direction](style.md) separately. A new prop, camera cut or palette can hide a weak timing choice.

## Isolate timing first

Keep the same distance, start, end, duration and ambient layers. Vary the time curve. Use a fixed neutral background and a visible destination for review. For an actual brand preview, render on the approved artwork too. Rotate the ordering or hide labels for a blind read.

![Same target, different timing, with the current position on each curve](motion-styles.webp)

Copy [motion-styles.mjs](../scripts/motion-styles.mjs) and [motion.mjs](../scripts/motion.mjs) together. No renderer is required for pose calculation. Times are seconds for cycle, fractions for timing, stagger and detents. These ten curves are authored study approximations. The source of inspiration was comparing one indicator across [TypeUI navigation examples](https://www.typeui.sh/ui-animations/navigation-indicator), one [fill](https://www.typeui.sh/ui-animations/progress-bars) and one [mark](https://www.typeui.sh/ui-animations/selection-controls). No proprietary prompts, measured TypeUI constants or network calls are needed.

| Intent | Preset | Test the distinction |
|---|---|---|
| Constant travel | linear | Equal distances on successive frames |
| Early arrival | ease-out | Covers 87.5% in the first half, with a soft end |
| Quiet symmetry | smooth | Stops at both ends without leaving the interval |
| Preparation | anticipate | First travels 11% backwards. Leave room at launch |
| Sudden lock | quick-snap | Holds until 18%, then finishes at 43% |
| Momentum | overshoot | Passes the target once, peaking at 114% |
| Firm response | snappy-spring | Short recoil with a 112% first peak |
| Soft response | wobbly-spring | Repeated crossings with a 117% first peak |
| Discrete poses | stepped | Six changes without tweening. Check holds at export rate |
| Hard boundary | bounce | Returns from the near side of the target, never beyond it |

The example uses a five-second cycle. Use positions outside [0,1] for travel. Clamp opacity, trim, and any other bounded channel. Assign the return its own curve when the return should feel different. The clock is absolute and the return is measured from the far endpoint. The dashed guide is fixed.

```js
import { styles, cycle, timing, measure } from './motion-styles.mjs'

export function drawFrame(g,t) {
  g.save()
  g.fillStyle='#101317'
  g.fillRect(0,0,880,600)
  styles.forEach((style,i)=>{
    g.save()
    g.translate(440*(i%2)+20,120*Math.floor(i/2))
    const x=70+260*cycle(t,style)
    g.fillStyle='#f2e9db'
    g.font='bold 17px Arial'
    g.fillText(style,0,24)
    g.strokeStyle='#707980'
    g.lineWidth=1
    g.beginPath()
    g.moveTo(70,50); g.lineTo(330,50)
    for (const v of [70,330]) {g.moveTo(v,32); g.lineTo(v,68)}
    g.stroke()
    g.strokeStyle='#f9f1db'; g.lineWidth=4
    g.beginPath(); g.ellipse(x,50,12,14,0,0,2*Math.PI); g.stroke()
    g.strokeStyle='#ff6856'
    g.beginPath(); g.moveTo(x-13,66); g.lineTo(x+13,34); g.stroke()
    g.strokeStyle='#dd8968'; g.lineWidth=1.6
    g.beginPath()
    for (let j=0;j<=300;j++) {
      const u=j/300
      if(style==='stepped' && j%50===0 && j>0) g.lineTo(70+260*u,104-23*timing(style,(j-1)/300))
      g.lineTo(70+260*u,104-23*timing(style,u))
    }
    g.stroke()
    const seconds=((t%5)+5)%5
    const u=Math.min(1,Math.max(0,(seconds-(seconds>=3?3:.5))/1.5))
    g.beginPath(); g.arc(70+260*u,104-23*timing(style,u),3.4,0,Math.PI*2)
    g.fill()
    g.restore()
  })
  g.restore()
}
export const comparison=styles.map(style=>({style,...measure(style)}))
```

## Change choreography after the timing test

If the user wants several distinct performances, change the lead, order or path while the artwork remains locked. Name the event and ending. These are candidate mechanisms, independent of subject.

| Mechanism | What leads | How it resolves |
|---|---|---|
| Trace | A highlight follows the actual contour by distance. Compare against a flat wipe across the same curve | Slow at the end and shrink the tail. Fade before returning the pen |
| Convergence | Two tips start at the same pin and follow opposite sides toward one seam | Normalize each side by its own length so the tips arrive together. Use one glint at contact |
| Magnetic stops | A single reflection travels past landmarks and eases into each stop | Hold briefly, then release. Hide the reset in a dim interval. For overshoot beyond an endpoint, extend the geometry first |
| Shared element | Match a specific feature, such as a round clasp, to a matching counter in the wordmark | Interpolate centre, radius and orientation along one continuous route. Crossfade detail only at registration. Keep one visible carrier |
| Stagger or wave | Delay the same action by order, or by distance to an emitter | Keep total time constant. Reverse the exit order if the wave should contract |
| Layered drag | A near layer moves farther than its backing, the free cloth tip follows late | Hold the anchor to the character. Inspect revealed gaps and the [cloth study](wanderer.md) |

For the path examples below, segment returns an ordered polyline. Draw it with moveTo then lineTo. Reuse the sampled track for a luminous tip and its tail. Build it once outside the render loop. For a closed path include the first point again at the end.

```js
import { timing, stagger, detents, tracePath } from './motion-styles.mjs'
const track=tracePath([[0,0],[0,50],[30,80],[95,80]])
export function pose(u) {
  const v=timing('smooth',u)
  return {
    trace:track.segment(Math.max(0,v-.18),v),
    converging:[track.at(v/2),track.at(1-v/2)],
    magnet:track.at(detents(u,[0,.25,.68,1])),
    letters:[0,1,2].map(i=>stagger(u,i,3,{spread:.35,style:'snappy-spring'}))
  }
}
```

## Direct and verify the comparison

- Separate the trigger from its response. A hover, a completed upload and a loop reset have different meanings. For a silent film substitute a visible cause. Use the [chart](https://www.typeui.sh/ui-animations/charts), [slider](https://www.typeui.sh/micro-interactions/sliders) and [shared element](https://www.typeui.sh/micro-interactions/cards) pages as optional references.
- For a loop, cycle(t,style,{duration:5,cues:[.1,.4,.6,.9],back:'smooth'}) holds at rest, goes out, holds at the target, comes back and rests. For an ident use one-way timing and hold the final name. For a stagger, spread reserves a fraction of the fixed total window for all start delays together.
- measure(style) samples the outbound curve at 1,500 intervals. Multiply first and settled by the travel duration. The first is when it reaches 98%. The second is when all subsequent samples stay within 98–102%. These are design measurements. Confirm the encoded cadence at the intended fps. In this study the wobbly spring arrives earlier but settles later than the snappy spring.
- Leave a margin on both ends for negative and positive travel. At 40 pixels a 2.5% shift is one pixel. Check the silhouette, protected negative space and title at full size and chat size. Compare the final two frames and first two after decoding. Follow [delivery](delivery.md) for media checks.
- For interactive comparisons, provide pause, scrub, replay and reduced motion. For fixed media offer a quiet still when relevant. Avoid flashing as a substitute for readable displacement.
