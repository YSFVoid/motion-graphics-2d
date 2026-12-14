# Choosing and building a visual style

Read this before committing to a look, or when the user asks for style directions, variants or a restyle. It condenses the design-review practice of [impeccable](https://github.com/pbakaus/impeccable), [unslop](https://github.com/heydamir/unslop) and the [ui-ux-pro-max](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill) catalogues, adapted to rendered motion, plus four treatments that were built and reviewed on the Nexus Team mark.

![Four Nexus Team directions: Neon Drive, Blueprint, Street, Terminal](styles-board.webp)

## Pick a world, then commit

1. State in one sentence each: what the subject is, where the audience meets it (a Discord server on a phone, a stream overlay, a launch video), its cultural home, and what this asset must prove.
2. Name the rut: the look every competitor ships and its predictable opposite. Spend at most one direction on the literal reading of the name or metaphor.
3. List candidate worlds the audience knows by heart: notation systems, print traditions, places, objects, signage, screens. Span at least three material families (light, print, object, place, screen). Tools the audience operates, such as terminals and HUDs, count toward the rut.
4. Develop the requested number of directions, three or four by default. Each gets its own ground and palette, material, type voice and one **signature motion event** that comes from the subject. Differentiate them by silhouette and motion, not by tint alone.
5. Present them side by side at real size with the hero frame of each, plus the chat-size crop. Let the user choose before building a full pack.

A pinned brief beats every rule below. A requested era, palette or font is honoured even when it matches a pattern on the refuse list.

## Refuse unless the world asks for it

- Purple-to-blue or violet-to-pink gradients, gradient text, radial washes, glossy blobs, orbs, nebulas, chrome liquid.
- Zero-offset coloured halos as decoration. Glow belongs to worlds that are literally light: neon, phosphor, LEDs, flames.
- Uniform random dots or floating particles as filler. Group particles into filaments with falloff, tie them to an event, or drop them.
- Monospace as a "technical" costume. Use it for code, data and measurement.
- Costume copy: fake terminal commands, fake status lines, invented numbers. A dimension label must measure something real.
- System display faces (Impact, Arial Black, plain platform sans) as the display voice. Embed a licensed face and confirm Arabic shaping where needed.
- Emoji or Unicode glyphs standing in for drawn icons.
- Hate, militarist or supremacist emblems as ornament, including stylised sun-ray flags.

Keep the chrome quiet and put richness into one or two moments.

## Motion rules for a style

- One authored event per loop, built from the subject, then calm. Cut scattered effects and identical fades.
- Ambient layers: at most three, with a primary cycle of 3–8 s. Each ambient movement must stay visible at the shipped size.
- Arrivals use exponential ease-out. Exits are faster than entrances. Bounce and elastic need a reason.
- Every loop needs a hero frame that works as a still. Choose it away from transient effects; a frame on the tail of a glitch reads as a defect.

## Four reviewed treatments

Each was rendered as a 4 s loop at 25 fps (100 frames, avatar 512² and banner 960×540) and passed a seam check. Times below are seconds within that loop.

### Neon sign

- **Tube:** fill the path with a near-black, stroke it twice in the tube colour with `shadowBlur`, then stroke a thin near-white core. `shadowBlur` is in device pixels, so multiply it by the current scale.
- **Signature:** the main letter fails and re-ignites. Flicker on a deterministic hash of the frame index (`hash(floor(t*25))`), then a Gaussian surge on re-ignition. A light pulse travels along the trail's centreline Bézier.
- **Ground:** a striped sun whose stripes slide an integer number of bands per loop, and a perspective floor whose rows advance an integer number of spacings per loop.
- **Pitfall:** pink type over a pink grid lost contrast. A dark elliptical pool under the wordmark fixed it without removing the grid.
- **Risk:** synthwave sun and grid is the familiar reading of "neon". The failing tube makes it specific.

### Blueprint

- **Drawing:** white outlines over a filled paper colour, so lines behind the mark are hidden by the fill. Dash the orbit where it passes behind, using the hidden-line convention.
- **Signature:** a plotter pen inks the trail over its dashed pencil line. Clip with a half-plane that advances along the trail's axis, hatch inside, then fade back to pencil late in the loop.
- **Detail:** dimension lines measure real geometry (the Nexus mark is 428 design units tall). Graduated rings rotate a whole number of ticks per loop; dash offsets move a whole number of pattern lengths.
- **Pitfall:** hairlines vanish when scaled down. Floor line widths in device pixels (`Math.max(3, 1.8 / scale)`). Even so, one-ink line art stays weak at 40 px; say so.

### Street

- **Drawing:** stack offset copies of each path: black at (+16,+18), brand colour at (+8,+9), then the black-outlined fill with a clipped inner highlight.
- **Signature:** three claw slashes along the mark's diagonal. Anticipation (crouch over 0.3 s), impact at about 1.0 s, then a damped wobble `exp(-6h)·sin(26h)` on non-uniform scale. Seeded splatter flies outward, drips and fades over 0.8 s; slash scars fade by about 3.6 s.
- **Ground:** cache the concrete wall, spray halo and halftone corners once per size.
- **Pitfall:** floating dots added on top made a busy wall busier and added 41–61 % to the GIF size (avatar 3.06 → 1.90 MB, banner 5.30 → 3.77 MB once removed). Removing them kept the slash as the single moment.

### CRT phosphor

- **Drawing:** rasterise the mark at a low resolution (about 72 columns for an avatar, 168 for a banner), threshold alpha, upscale with `imageSmoothingEnabled = false`, punch pixel gaps, and cache tinted copies. Add scanlines and a vignette as a cached overlay.
- **Signature:** a glitch burst at about 2.05 s: RGB split with `lighter` compositing, then horizontal band offsets blitted from a clean source frame. A scanline glow rolls once per loop and starts and ends off screen, so the seam stays clean.
- **Pitfall:** typed commands and status lines read as costume. The mark carries the world without them.

## Verify a style before delivery

- Look at the hero frame, the chat-size crop (40 px circle) and a contact sheet of the loop together.
- Check that every periodic channel completes whole cycles: stripes, grid rows, dash offsets, rotations, particle ages.
- Run the seam check from [delivery](delivery.md) on the encoded file. Compare file sizes: decoration that adds nothing often adds tens of percent to a GIF.
- Run the refuse list over the render, not the code.
