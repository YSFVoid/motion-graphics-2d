# motion-graphics-2d changelog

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
