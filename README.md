# motion-graphics-2d

An agent skill for code-driven 2D motion: logo reveals, character rigs, kinetic type, orbiting objects with light trails, and Discord avatar, banner, emote and sticker loops. It covers direction, construction, rendering and checks on the encoded file. It works with Claude Code and other agents that read `SKILL.md`.

![A rocket docking flight and a point light orbiting a flower, both drawn by the orbit.md examples](skills/motion-graphics-2d/references/orbit-demo.webp)

## Install

Run this from your project. It needs Node.js 22.20 or later and [Git](https://git-scm.com/downloads):

```sh
npx skills add YSFVoid/motion-graphics-2d
```

[skills](https://github.com/vercel-labs/skills) asks which agents to install for: Claude Code, Codex, Cursor and others. Add `-g` to install for all your projects instead of the current one, or `-a claude-code` to skip the agent prompt:

```sh
npx skills add YSFVoid/motion-graphics-2d -g -a claude-code
```

No Git? This command installs the same files from the latest release zip:

```sh
npx skills add https://github.com/YSFVoid/motion-graphics-2d/releases/latest/download/motion-graphics-2d.zip
```

Without Git, the plain command fails with `SKILLS_GIT_CLONE_FAILED ... spawn git ENOENT`. On Windows, install Git with `winget install --id Git.Git -e`, open a new terminal, and run the plain command again.

To install by hand, download `motion-graphics-2d-v<version>.zip` from [Releases](../../releases) and unzip it so that `SKILL.md` ends up at `~/.claude/skills/motion-graphics-2d/SKILL.md` (all projects) or `<project>/.claude/skills/motion-graphics-2d/SKILL.md` (one project). `agents/openai.yaml` holds the display name and default prompt for Codex.

To update later, run `npx skills update motion-graphics-2d`.

## What's inside

Paths are relative to `skills/motion-graphics-2d/`.

| Path | Contents |
|---|---|
| `SKILL.md` | When the skill applies, how to choose the work and the order of steps |
| `references/production.md` | Drawing, pivots, Arabic type, timing by intent, effect recipes, audio sync |
| `references/delivery.md` | Output profiles per use, loop assembly, encoder and inspector commands |
| `references/orbit.md` | Orbit planning, crop audits per layout, depth-split light trails, a runnable example |
| `references/style.md` | Picking a visual world, a refuse list, motion rules and four reviewed treatments |
| `references/motion-study.md` | Case study of two shipped packs with measured timing and a fitted blink |
| `scripts/motion.mjs`, `blink.mjs` | Easing, settle, phase, glitch bands, ribbon and blink functions |
| `scripts/orbit.mjs`, `orbit-light.mjs`, `nexus-paths.mjs` | Orbit tracks, crop audits, Canvas 2D lighting and three reference flight paths |
| `scripts/encode.py`, `inspect_motion.py` | PNG sequence to MP4, VP9 alpha WebM or GIF, and checks on the decoded result |

`motion-study.md` and most of `orbit.md` are written in Arabic. The rest is in English.

![Four directions for one mark: Neon Drive, Blueprint, Street, Terminal](skills/motion-graphics-2d/references/styles-board.webp)

## Requirements

The skill only needs these when the agent renders:

- An ES module runtime for the `.mjs` helpers (tested on Node 26). They import nothing outside the folder.
- Python 3.10+ with Pillow for `encode.py` and `inspect_motion.py`.
- FFmpeg and FFprobe with libx264, libvpx-vp9 and the palette filters (tested on FFmpeg 9).

## Development

`dev/` is not part of the release package.

```sh
npm install              # @napi-rs/canvas, used by the checks and the demo render
node dev/test.mjs        # 9 release checks
node dev/demo.mjs        # re-render references/orbit-demo.webp from the orbit.md examples
python dev/package.py 1.1.0
```

Attach the zip to each release twice: once under its versioned name and once as `motion-graphics-2d.zip`, the name the no-Git install URL points to.

The checks cover frontmatter, links and unused files, stale numbers, helper behaviour, crop audits for the three Nexus paths, every JavaScript example in the docs, and encode and inspect round trips (MP4 with audio, WebM alpha, looping GIF), including the cases that should fail. `package.py` writes `dist/motion-graphics-2d-v<version>.zip` with fixed timestamps, refuses to overwrite, and verifies every file in the archive by SHA-256.

See [CHANGELOG.md](CHANGELOG.md) for release notes.

## License

[MIT](LICENSE)
