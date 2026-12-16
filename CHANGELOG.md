# motion-graphics-2d changelog

## 2.2.0 (16 Dec 2026)

- Added an optional local MCP server with eight tools. The SDK tests cover previews, saved projects, rendering and review.
- Fixed MP4 and MCP exports when only scene B uses an imported image. Scene A now renders without the file and the project keeps its name for B.
- Replaced two reference frame sheets with original diagrams of cue timing and blink curves.
- Fixed ambiguous liquid and ink selections across the offline studio, comparison view and MP4 renderer.
- Kept project imports compatible with 2.0.0 and 2.1.0.

## 2.1.0 (15 Dec 2026)

- Added six Nocturne animations, an editable Night watch example and an animated gallery.
- Added scene search, linked A/B playback, timeline markers, audio import, camera controls and circular preview.
- Added project restore, 2.0.0 recipe migration and shared browser and MP4 timing.
- Added animated WebP export and decoding, review graphs and a moving polygon check for protected regions.

## 2.0.0 (15 Dec 2026)

- Added 16 motion performances, 14 transitions and 10 seeded effect families.
- Added parented rigs, inverse kinematics, weighted meshes, cloth constraints, flocking and a depth camera.
- Added shaped word reveals, sound synthesis, an energy follower and a shared shot timeline.
- Added decoded colour tracking, an animated diagnostics overlay and configurable delivery checks.
- Added an offline comparison studio, a 46-scene collection, settings export and an MP4 renderer. Existing 1.x helpers remain available.

## 1.3.0 (14 Dec 2026)

- Separated motion studies on approved artwork from visual restyles.
- Added ten authored timing presets, a loop clock, fixed-duration staggers, detents, path tracing and arrival versus settling measurements.
- Added a synchronized timing study and executable examples for timing and choreography.

## 1.2.0 (14 Dec 2026)

- Added the VØX Wanderer study, a runnable Canvas scene and an animated preview.
- Separated wing timing, perspective and occlusion for avatar, profile and server layouts. Added anchored cloth, orbiting lights, glints and looping embers.
- Added tests for retiming, depth order, protected regions, cloth anchors and loop continuity.

## 1.1.0 (14 Dec 2026)

- **Nexus reference paths updated to the shipped Eclipse flights.** `nexus-paths.mjs` now holds the 6 s avatar, banner and wide routes, matching the shipped Eclipse routes pose for pose, and exports `period` and `nexusLayout`.
- **orbit.md corrected.** Crop table, avatar framing and example crop now use Eclipse values (avatar circle centre (21.84, −7.28), radius 455; banner centre (960,390)). Wake length is 1.28 s / 1.07 s, the intro landing hit is 7.36 s, and 6 s loop frame counts replace the 4.8 s ones. The satellite example is exported and runs at 3 s.
- **orbit-demo.webp re-rendered** from the two orbit.md examples verbatim: 660×330, 150 frames, 6 s.
- **New reference: style.md.** How to derive and present style directions, a refuse list for AI-default decoration, motion rules for a style, and four reviewed treatments (neon sign, blueprint, street, CRT phosphor) with their pitfalls. Includes `styles-board.webp`. SKILL.md links it and its description mentions style directions.
- **Prose pass.** Removed vague headings, a misdescribed parameter and an imprecise size figure, and replaced two dead chat links in motion-study.md with plain text.
- **MIT licence.** `LICENSE` at the repository root, `LICENSE.txt` inside the skill and a `license` field in the SKILL.md frontmatter.
- **Install with `npx skills add YSFVoid/motion-graphics-2d`.** The skill now lives at `skills/motion-graphics-2d/`, where the skills CLI looks first.
- **Release checks** in `dev/test.mjs`: frontmatter, links and orphan files, stale numbers, helper behaviour, Nexus crop audits, every documented JS example, and encode/inspect round trips for MP4 with audio, WebM alpha and looping GIF, including expected failures.

## 1.0.0

- First package: SKILL.md, production, delivery, orbit and motion-study references, the 777 reveal and blink sheets, and the orbit, lighting, motion, blink, encode and inspect helpers.
