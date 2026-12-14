# حركة المدار والضوء حول الشعار

في Nexus كان الصاروخ جزءًا من الرسم. يبدأ من مكانه، يتراجع قليلًا، ينطلق خلف الحرف، يمر أمامه، ويرسم الخط المائل في طريق العودة. اختَر فعلًا يخص الهوية الحالية. قد تعود نقطة مضيئة إلى حرف، أو تتبع كرة مسارًا حول شارة. حافظ على الاسم مقروءًا في أقرب مرور. استعمل الألوان والرسوم الخاصة بالمشروع الحالي.

![الدوران والمرور خلف الحرف ثم العودة](orbit-phases.png)

## تخطيط المسار

- افصل الشكل المتحرك عن الشعار. ثبّت نقطة الارتكاز في جسمه وعرّف نقطة انبعاث الضوء في إحداثياته المحلية. احذف النسخة الثابتة من الجسم أثناء الرحلة. يمكن تخفيف الخط الأصلي حتى تعيده الحركة عند الوصول.
- حدّد الوضع النهائي أولًا. ضع زمن الترقّب، القوس البعيد، أقرب مرور، ثم لحظة الالتحام. اربط اتجاه الحركة بمماس المنحنى. أثناء التراجع القصير ثبّت اتجاه المقدمة حتى لا يلتفّ الجسم 180 درجة. عند الالتفاف السريع راجع اتجاه المقدمة بين الإطارات.
- صمّم المنعطفات البعيدة وراء الحرف والأقواس القريبة أمامه. بدّل العمق قرب حافة خالية حتى لا يقفز الجسم كاملًا عبر النص. خفّض المقياس في الخلف، وزده في الأمام، وأمل الزعانف عند المنعطف. لا تدوّر اللوحة كلها.
- في حلقة مستمرة طابق الموضع والسرعة والاتجاه والميل عند الوصلة. في حلقة الإقلاع والعودة اخفض الدفع عند الالتحام. للمقدمة ذات التشغيل الواحد أدخل المدار بعد اكتمال الرمز، وأوقف ساعته عند الوضع الأخير حتى لا تقلع الشخصية مرة أخرى أثناء القراءة.

## إعادة التكوين للمقاسات

![مسار للبانر العريض ومساران للأفتار وبانر السيرفر](orbit-layouts.png)

| المشهد | الإخراج | اختبار القص في إحداثيات المسار |
|---|---|---|
| avatar | مسار مضغوط حول الحرف. افحص المقدمة والزعانف داخل الدائرة عند 32 و64 بكسل | مركز الدائرة (21.84, −7.28) ونصف القطر 455 |
| banner | قوس عريض فوق الاسم مع عبور مقدمة الحرف | لوحة 1920×1080، مركز الرمز (960,390) |
| wide | امتداد تحت الاسم، ثم منعطف بعد آخر حرف وعودة من أعلى | لوحة 1920×640، مركز الرمز (425,320) ومقياس 0.82 |

هذه قيم إصدار Nexus Eclipse، ويحفظها `nexusLayout` في [nexus-paths.mjs](../scripts/nexus-paths.mjs). صمّم مسارًا جديدًا عندما يتغير موضع الشعار أو اتساع الكلمة. اترك هامشًا للوهج. عند اقتراب طرف من الحافة غيّر نقطة المنعطف ومماسها ثم أعد الفحص. افحص أيضًا ابتعاد الاسم عن مواضع واجهة المنصة.

## مثال قابل للتشغيل

Copy [orbit.mjs](../scripts/orbit.mjs), [orbit-light.mjs](../scripts/orbit-light.mjs) and, for the three reference paths, [nexus-paths.mjs](../scripts/nexus-paths.mjs) into the project's source directory. These ES modules use seconds, Canvas 2D and no package imports. The current renderer supplies a context. Create the track once. The neutral diamond below is a test fixture. Replace the two drawing callbacks with the new art.

```js
import { nexusOrbit } from './nexus-paths.mjs'
import { auditCrop } from './orbit.mjs'
import { drawOrbit, rocket, glow, glint } from './orbit-light.mjs'

const track = nexusOrbit('avatar')
// Test the demonstration rocket's own outline, which is wider than the original fin.
const bounds = auditCrop(track,
  [[75,0],[-101,60],[-101,-60],[-65,26],[-65,-26]],
  {cx:21.84, cy:-7.28, radius:455})
if (bounds.clippedSamples) throw new Error('Move the turn inward or widen the crop')
export {bounds}

export function drawFrame(g, size, seconds) {
  g.save()
  g.clearRect(0,0,size,size)
  g.translate(size*.476,size*.508)
  g.scale(size/910,size/910)
  drawOrbit(g,track,seconds,{
    drawBody: rocket,
    drawMark(ctx,p) {
      ctx.save()
      ctx.translate(0,p.bob)
      ctx.beginPath()
      for (const r of [200,106]) {
        ctx.moveTo(0,-r)
        ctx.lineTo(r,0)
        ctx.lineTo(0,r)
        ctx.lineTo(-r,0)
        ctx.closePath()
      }
      ctx.fillStyle='#dcecff'
      ctx.fill('evenodd')
      ctx.clip('evenodd')
      glow(ctx,p.x,p.y-p.bob,230,'#00aaff',.74*p.power)
      ctx.restore()
      // The rocket docks at 5.55 of 6 source seconds.
      const flash=Math.exp(-.5*((p.phase-.925)/.014)**2)
      glint(ctx,p.x+72*p.scale*Math.cos(p.angle),p.y+72*p.scale*Math.sin(p.angle),40*flash,'#00bdff',.15)
    }
  })
  g.restore()
}
```

## Authoring a different orbit

Use `createOrbit` from `orbit.mjs`. Each row holds source seconds, x, y, tangent in degrees, speed in units per source second, signed depth and bank. Positive y points down. Depth and bank range from −1 to +1. The last row closes the cycle. Nonzero speed at the join is valid when the end tangents agree. This example runs continuously without a docking pause.

```js
import { createOrbit } from './orbit.mjs'

export const satellite = createOrbit([
  [0,  300,   0, -90, 250,  0,  .5],
  [1,    0,-145,-180, 470, -1,   0],
  [2, -300,   0,  90, 250,  0, -.5],
  [3,    0, 145,   0, 470,  1,   0],
  [4,  300,   0, -90, 250,  0,  .5]
], {duration:3, depthScale:.24, smoothing:.055})
```

- `nexusOrbit('wide', 4.8)` retimes the 6 s Eclipse flight to 4.8 s, preserving the path, as the Eclipse intro did. `period` and `nexusLayout` are exported beside it. `createOrbit` also accepts `duration`, `bob` amplitude, `depthScale`, `smoothing` in source seconds, `holdHeading` as an array of [start,end,degrees] and `thrust` as [riseStart,riseEnd,fadeStart,fadeEnd] in **source seconds**. Omit thrust for continuous light. The default scale is `1 + 0.34 × z`.
- `track.pose(t)` returns x, y including bob, bob offset, angle in radians, speed along the centre path, signed z, bank, scale, power, phase and history. A docked flight limits history to elapsed time since ignition so a prior lap cannot leave an early streak. Continuous motion wraps the wake across the join. Time wraps, including negative times. Tangents use cubic Hermite interpolation. Headings are unwrapped before Gaussian smoothing so crossing ±π does not create a reversed turn. Compare headings modulo a full revolution.
- `drawOrbit(g,track,t,options)` receives `drawBody(ctx,p)` in a frame already translated, rotated and scaled, nose facing +X. Apply bank to the appropriate parts there. `drawMark(ctx,p)` draws the fixed scene in the outer frame. Shadow, type, mark and highlights must share the intended draw order. Adjust `nozzle` (positive distance behind the pivot), `width`, `lag` (output seconds), `particles`, `wake` and the CSS colours `color`, `edge` and `core`. For a small point light start with `nozzle:0, particles:0, wake:false` and set width to the emitter diameter. Prefer six-digit hex colours so the glow can fade to transparent at matching RGB without darkening the surface. For an entirely different material, use the pose alone.
- `auditCrop(track,outline,crop,samples)` checks local [x,y] vertices against a circle or rectangle in track space. Use `{cx,cy,radius}` or `{cx,cy,width,height}`. Include the widest bank and the stroke in the outline. It returns clippedSamples, minClearance, worstTime and maxTurnDegreesPerSample. A negative clearance indicates a crossing. A high turn near a slow knot calls for a broader bend or a longer turn. Sample the export times too. This test omits glows, title collisions and custom parent transforms. Verify actual frames separately.

## ضوء مرتبط بالحركة

1. ضع اللهب في مؤخرة العنصر ضمن تحوّله المحلي. اربط شدته بالتسارع وخفّضه عند الالتحام. اجعل تغيّر الشدة دوريًا في الحلقات.
2. ارسم الأثر من مواضع سابقة على خط الزمن نفسه. افصله عند تغيّر إشارة العمق. قد يظل الذيل خلف الحرف بعد عبور الجسم أمامه. لا تنقل الذيل كله إلى طبقة المقدمة دفعة واحدة.
3. ابنِ الذيل من وهج عريض منخفض الشدة وشريط مشبع وقلب رفيع فاتح. أضف خيطًا متأخرًا وذرات تتبع اتجاه المماس إذا كانت مقروءة. في Nexus Eclipse استمر الذيل الرئيسي نحو 1.28 ثانية للأفتار والبانر، و1.07 ثانية للعريض. تُستمد مواقع الذرات من الزمن حتى تعطي إعادة التصيير النتيجة ذاتها.
4. قصّ الضوء المنعكس بقناع سطح الحرف، وحوّل موضع الضوء إلى إحداثيات السطح نفسه. يمكن إزاحة الشعار قليلًا عكس اتجاه الجسم عند المرور القريب. اربط لمعة قصيرة بالمقدمة عند الوصول. حافظ على تباين الكتابة وتجنّب الوميض المتواصل.
5. عند تصدير طبقة شفافة افحص قناة ألفا بعد فك الترميز. عالج قطع الجسم بإعادة التخطيط. إذا بقي وهج خافت على الحواف فقط، طبّق قناعًا تدريجيًا في آخر 5% من المساحة مع إبقاء الجسم صلبًا. اختبر خلفية بيضاء وأخرى داكنة.
6. في المقدمة الصوتية حرّك موضع الصوت يمينًا ويسارًا مع موقع العنصر في الكادر. اربط أعلى شدة بأقرب مرور واجعل ضربة الوصول متزامنة مع اللمعة. في إصدار Nexus Eclipse كانت المقدمة 8.6 ثوانٍ، ودخل المدار عند 2.92 ثانية بمسار الست ثوانٍ مضغوطًا في 4.8 ثانية، ووقعت ضربة العودة عند 7.36 ثانية. أبقِ حلقات الأفتار والبانر صامتة ما لم يطلب المستخدم صوتًا.

## مراجعة الإخراج

![اختبار محرك واحد في مثالين مستقلين عن هوية Nexus](orbit-demo.webp)

تُظهر المعاينة الفرق بين إقلاع وعودة في 6 ثوانٍ ودوران مستمر لنقطة ضوئية حول زهرة في 3 ثوانٍ. الشفرتان أعلاه هما ما رسم المعاينة حرفيًا. تتكرر المعاينة المشتركة بعد 6 ثوانٍ، فيكمل الصاروخ دورة وتكمل النقطة دورتين.

For a 6 s loop, render 150 unique GIF frames at 25 fps, 300 frames at 50 fps or 360 at 60 fps. Confirm the intended rate in the encoded file. Compare the idle pose, far crossing, closest pass and return. View the circular crop and wide version together. For two nested loops with different lengths, map their phases to the shared preview duration or choose a common multiple. Use the project's own palette and artwork for delivery. The two reference sheets are for study only.

