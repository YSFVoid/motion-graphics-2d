![Motion Graphics 2D. A folded paper bird flies over mountains at sunset.](assets/cover.webp)

# Motion Graphics 2D

Give your agent a logo and ask it to animate the part people recognize. A rocket can trace the slash in a wordmark. A bird can carry a light across a character’s cloak. The [skill](skills/motion-graphics-2d/SKILL.md) shows the agent how to build the motion in code and check the exported loop.

**[Try Motion Studio](#try-motion-studio) · [Install the skill](#install-the-skill) · [Set up MCP](skills/motion-graphics-2d/references/mcp.md) · [Changelog](CHANGELOG.md)**

## Try Motion Studio

Open [playground.html](skills/motion-graphics-2d/references/playground.html) from a local copy of this repository. The page runs offline. Choose **Open project**, load [night-watch.json](skills/motion-graphics-2d/references/night-watch.json) and press **Play**.

![Night watch and five other animated scenes from the Nocturne collection](skills/motion-graphics-2d/references/nocturne.webp)

Step through the raven’s flight with the arrow keys. Watch where the light falls as the bird crosses the eclipse. Switch to a square frame and turn on the circular preview to see how the silhouette holds up as an avatar.

Studio has 52 scenes. To try your own mark, load a transparent PNG, choose **Performance** and compare two timings with **Compare in sync**. Studio exports scene A. Swap A and B to export the other take. Keep your original image next to the project JSON so you can load it again.

The browser exports a PNG frame, animated WebP or silent WebM. For MP4 with sound, use the [local renderer](#render-an-mp4) or the [optional MCP server](skills/motion-graphics-2d/references/mcp.md).

## Install the skill

For this checkout, run the [skills CLI](https://github.com/vercel-labs/skills) from the repository root with Node.js 22.20 or later.

```sh
npx skills add .
```

To install the version on GitHub, run this from your project with [Git](https://git-scm.com/downloads) installed.

```sh
npx skills add YSFVoid/motion-graphics-2d
```

Choose your agent when prompted. Add `-g` to install across projects, or `-a claude-code` to select Claude Code. To update, run `npx skills update motion-graphics-2d`.

Without Git, you can install from the latest published ZIP.

```sh
npx skills add https://github.com/YSFVoid/motion-graphics-2d/releases/latest/download/motion-graphics-2d.zip
```

For a manual install, download a version from [Releases](https://github.com/YSFVoid/motion-graphics-2d/releases). Extract the `motion-graphics-2d` folder into your agent’s skills directory. For example, Codex should find `~/.codex/skills/motion-graphics-2d/SKILL.md`. For Claude Code, use `~/.claude/skills/motion-graphics-2d/SKILL.md`.

### Give the agent a brief

> Use motion-graphics-2d with my transparent logo. Make two four-second loops. In one, the rocket slips behind the letters. In the other, it draws the underline as it lands. Show both at 40 px and full size before exporting the banner.

![A rocket returns to a mark while a light circles a flower](skills/motion-graphics-2d/references/orbit-demo.webp)

The [orbit example](skills/motion-graphics-2d/references/orbit.md) shows how to split the trail in front of and behind the artwork. For other ideas, [compare ten timing curves](skills/motion-graphics-2d/references/motion-styles.webp) or [animate a bird and scarf](skills/motion-graphics-2d/references/wanderer.md).

### Connect an agent to Studio

The [MCP setup guide](skills/motion-graphics-2d/references/mcp.md) covers the separate runtime and workspace settings. Start with `motion_catalog` to see which scenes accept your logo. Ask for four frames with `motion_preview` before committing to a render. The guide lists all eight tools and includes a sample request.

## Render an MP4

From the repository root, install the Canvas dependency and render the six-second sample. Use a new output filename each time. The renderer needs Node.js and FFmpeg with H.264 and AAC. The review command also needs FFprobe, Python 3.10+, Pillow and NumPy.

```sh
npm ci
python -m pip install Pillow numpy
node skills/motion-graphics-2d/scripts/render.mjs skills/motion-graphics-2d/references/night-watch.json watch.mp4
python skills/motion-graphics-2d/scripts/study.py watch.mp4 --frames 180 --seconds 6 --audio --moving --json review.json
```

Open `review.json` in **Review → Open analysis**. Check the busiest frame and the join between the last and first frames. For a project that uses your image in scene A, append the image path after `watch.mp4`. If only B uses the image, leave it out.

See the [Studio guide](skills/motion-graphics-2d/references/studio.md) for camera controls, sound and the face mask check. The [delivery guide](skills/motion-graphics-2d/references/delivery.md) covers transparent WebM and GIF exports.

## Study the motion

The [Arabic case study](skills/motion-graphics-2d/references/motion-study.md) measures a staggered blink at 25 fps. Its diagrams separate the observed cues from the estimated timing between frames. For a new design, start with the [four visual treatments](skills/motion-graphics-2d/references/styles-board.webp) and the [production notes](skills/motion-graphics-2d/references/production.md).

## Development

Run these checks from the repository root after installing the rendering dependencies above. The video tests also use VP9 and GIF palette filters. The browser check defaults to Edge on Windows. Set `CHROME` to a Chromium executable on other systems.

```sh
node -e "require('node:fs').mkdirSync('dist',{recursive:true})"
npm test
node dev/browser.mjs skills/motion-graphics-2d/references/playground.html
```

For `npm run test:mcp`, install the [MCP runtime](skills/motion-graphics-2d/references/mcp.md) first. The tests launch their own server. Set `MOTION_RUNTIME` if you use a custom runtime directory.

| Task | Command |
| --- | --- |
| Rebuild Studio after editing browser modules | `node skills/motion-graphics-2d/scripts/playground.mjs dist/studio.html` |
| Rebuild the orbit, bird and timing examples | `npm run demo`, `node dev/wanderer.mjs`, `node dev/styles.mjs` |
| Render the gallery and sample project | `node dev/showcase.mjs --grid`, `node dev/nocturne.mjs` |
| Render the cover and mark | `npm run brand` |
| Draw the timing diagrams | `node dev/diagrams.mjs` |
| Render the 36-second demo | `npm run showcase` |
| Build and verify the skill ZIP | `python dev/package.py 2.2.0` |

Copy the rebuilt Studio file to `skills/motion-graphics-2d/references/playground.html` before running the integration tests. Package from a clean checkout. The packager includes every file in the skill directory, checks each file by SHA-256 and refuses to overwrite an existing archive. Release assets use the versioned filename and a second copy named `motion-graphics-2d.zip`.

### Update the ToolIndex listing

[Sync ToolIndex](https://github.com/YSFVoid/motion-graphics-2d/actions/workflows/sync-toolindex.yml) runs when you publish a stable GitHub release. Attach the versioned ZIP before publishing and mark the release as latest. The workflow checks the ZIP digest, counts the packaged files, Studio scenes and MCP tools, verifies the links and runs ToolIndex’s validator. It proposes the change through `YSFVoid/toolindex`. ToolIndex maintainers review and merge it.

For the first update, save a [classic access token](https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/managing-your-personal-access-tokens) from YSFVoid with only the `public_repo` scope as the [Actions secret](https://github.com/YSFVoid/motion-graphics-2d/settings/secrets/actions) `TOOLINDEX_TOKEN`. This scope allows writes across accessible public repositories. Set an expiration and rotate it before it expires. Only the publish job uses it.

To check the latest release without writing, run the workflow on `main` with **publish** unchecked. Check **publish** to retry after adding the secret or if another workflow published the release using `GITHUB_TOKEN`. A matching listing or a previously submitted PR for the same release skips creation.

[MIT license](LICENSE)
