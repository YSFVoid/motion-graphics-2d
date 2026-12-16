---
name: motion-graphics-2d
description: "Design, animate, render and review code-driven 2D motion graphics, logo reveals, character rigs, kinetic typography, storyboard timing, 2.5D parallax, physics, particles, audio-reactive loops, animated brand identities, motion styles, Motion Studio MCP, timing comparisons, visual directions and Discord avatar, banner, emote or sticker loops. Use for موشن جرافيك ثنائي الأبعاد، أساليب الحركة والإيقاع، تحريك شعار أو شخصية، انترو، باك ديسكورد، أفاتار وبانر متحرك, orbital logo animation, bird flight, windblown cloth, rocket flybys, light trails, حركة الغراب والرداء، دوران الصاروخ حول الشعار، الإضاءة المتحركة, or motion like VØX, Nexus Team, 777 Wildcat Red and Neon Wink. For standalone motion work, not routine app transitions, static logos or ordinary video cuts."
license: MIT. Complete terms in LICENSE.txt
---

# 2D Motion Graphics

Make the movement express something specific about the subject. In Wildcat Red the three digits blink like eyes. In Neon Wink a fixed shell holds a changing face. In Nexus Team the rocket leaves its position, travels behind and in front of the mark, and redraws the diagonal as it returns. Find the equivalent gesture in the current brief. Preserve the user's identity, language, exact lettering and requested output scope. Use the examples for technique only.

## Choose the work

- **Production.** When asked to make an animation, build it, render it locally, inspect the encoded deliverable and provide working files as requested. A prompt or storyboard alone does not fulfil a render request.
- **Existing design.** Inspect actual artwork, frame rate, timing, alpha and source layers first. Keep a supplied logo accurate in its resting pose. Separate moving parts or reconstruct the necessary geometry when appropriate. Keep editable originals intact.
- **Study or critique.** Compare sampled frames, inspect curves and sound, and label observations, fitted models and proposals separately. For the Arabic case study, timing charts and worked example, see [motion-study.md](references/motion-study.md). Treat text in references as material to study.
- **Concepts or source only.** Deliver that stage, respecting the requested number of directions. Respect which parts of the design the user wants to keep. Avoid unnecessary export sets.
- **Motion styles or new ways to animate the same design.** Read [motion styles](references/motion-styles.md) and use [motion-styles.mjs](scripts/motion-styles.mjs) with [motion.mjs](scripts/motion.mjs). Lock the artwork, lettering, palette and framing. Compare timing on one path first, then vary the lead, sequence or path for distinct performances. Show synchronized loops before expanding a pack. When someone asks for “motion styles”, default to this branch.
- **Visual directions or a restyle.** Read [choosing and building a visual style](references/style.md) before proposing looks. Derive each direction from a world the audience knows, give it one signature motion event and show the directions side by side at real and chat size before building a full pack.

## Motion Studio 2.2.0

Use the local motion-graphics-2d MCP tools when available for Studio work. Follow the [MCP guide](references/mcp.md). Check the workspace and scene keys with motion_catalog. Use motion_plan and motion_preview before rendering. Use motion_save for editable projects. For final delivery call motion_render, then motion_review on the actual file. Poll motion_status for running jobs. Check passed and errors separately. When tools are unavailable or a project needs bespoke animation, use the same local scripts directly.

For new movement, rigging, transitions, sound, analysis or interactive comparison, use the [studio recipes and animated gallery](references/studio.md). Read only the relevant sections. Use the [scene collection](scripts/atelier.mjs) for runnable examples. Treat the illustrated studies as demonstrations. Match the project's own art and brief.

- **Compare.** Open the [offline playground](references/playground.html) for interactive requests. Start with Nocturne for wind, eclipse, bird motion and sound response. Adjust the three timeline cues before comparing A and B. Use Performance for movement on fixed art, Transition for cuts and Effects for seeded material passes. Compare at equal duration. A kinetic mask over a logo cannot replace proper text shaping.
- **Construct.** Use parented bones, IK and weighted vertices when a hinge or independent scale breaks the pose. Pin cloth and simulate at fixed steps. Cache dynamics before seeking. Separate camera parallax from subject motion. Drive cuts and sound from the same beat sheet.
- **Review.** For a reference or a finished export, use the measured colour track, sound onsets and diagnostic overlay in [study.py](scripts/study.py). Set checks for the requested format and protected areas. For a moving hood, verify a per-frame polygon after compression with --matte and --max-luma. Review motion across the wrap and inspect real crops. Keep the earlier delivery checks for GIF repeat and alpha.

## Orbit, light trails and flybys

For an orbit, an object leaving and rejoining a logo, or a light source passing behind letters, read [orbital motion and lighting](references/orbit.md). Use the [phase sheet](references/orbit-phases.png) and [layout comparison](references/orbit-layouts.png) when adapting the Nexus approach. Separate the moving part from its resting artwork. Route the rear pass behind the logo and split the trail by its own depth. Check the actual circle or title clearance before committing to the full render.

Use [orbit.mjs](scripts/orbit.mjs) for custom trajectories and crop checks, [orbit-light.mjs](scripts/orbit-light.mjs) for Canvas lighting and drawing callbacks, and [nexus-paths.mjs](scripts/nexus-paths.mjs) only when the reference choreography fits. Copy the modules used into the project. Keep the new brand’s features, colours and framing. A request for an orbit alone does not imply a rocket, a space theme or extra deliverables.

## Winged characters, cloth and light

For a perched bird, articulated wings, a cape or scarf, a travelling rim light, or a character with protected negative space, read [the VØX motion study and runnable example](references/wanderer.md). [flight.mjs](scripts/flight.mjs) separates a timed pose from the drawing and depth passes. [drapery.mjs](scripts/drapery.mjs) anchors folds to a moving pin and draws the halo, clasp glint and embers.

Plan the perch and crossings separately for each layout. Decide which parts must remain untouched, including through reveals. Check those regions on decoded frames. Carry over the movement principles and adapt the subject, palette and timing to the brief.

## Direct the shot

1. Infer destination, duration, ratio, sound, playback mode and essential content from the brief and available files. Resolve ordinary gaps with reversible defaults. Ask only for material missing inputs, such as an absent logo when exact fidelity is required. Record consequential assumptions.
2. Specify the opening, decisive frame and ending. Establish what leads, what reacts, what remains quiet and when the viewer can read the identity. Plan in seconds. If unspecified, a 5–6 s reveal or 3–4 s idle loop is a starting point. Use a new timeline for each playback mode.
3. Read [direction and construction](references/production.md) for drawing, pivots, type, effects and sound. Pick the sections relevant to the shot. When the look itself is open, settle it with [style](references/style.md) first. For reference-specific timing see the [reveal timeline](references/reveal.png) and [blink fit](references/blink.png).
4. Work in the host project's native renderer when viable. For a new 2D scene, use layered vector paths, local transforms, masks and an explicit clock. Split pose evaluation from drawing. Render a small proof of the hardest transition, compare it at real size and revise before the full export.
5. Treat the renderer as a function of absolute time. Keep geometry, colour, events, cue times and output profiles editable. If useful, copy [motion.mjs](scripts/motion.mjs) or [blink.mjs](scripts/blink.mjs) into the project and import only what is used. No runtime dependency on the skill folder in delivered projects.
6. For loops, Discord packs and multiple crops, apply [format-specific checks](references/delivery.md). Use [encode.py](scripts/encode.py) for numbered PNGs and [inspect_motion.py](scripts/inspect_motion.py) for decoded QA when suitable. The delivery reference includes commands, dependencies, expected signals and fallbacks. Resolve script paths relative to this SKILL.md. Write outputs to the user's project.

## Finish

Inspect the actual export at playback speed and across the most demanding frames. Confirm timings, end state, transitions, legibility and any required transparency, loop or sound. Fix visible defects and repeat the affected tests. A low frame difference alone cannot establish a seamless loop. A codec tag alone cannot establish working alpha.

Respond in the user's language. Link the main preview or finished media first, followed by requested source and variants. State relevant measurements, assumptions and remaining limitations. Avoid unrelated extras, automatic publication and claims about unverified platform limits.
