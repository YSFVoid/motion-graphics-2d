# Motion Studio MCP

The local server is named `motion-graphics-2d`. Use it for Studio projects and short local clips. A client may prefix the tool names with the server name. Use the returned workspace as the base for relative paths. Do not assume it is the current shell directory.

## Choose a workflow

| Tool | Purpose |
| --- | --- |
| motion_catalog | Find scene keys, workspace, camera modes, sizes and rates. Filter with group, query or artwork. |
| motion_plan | Validate a project or scene and calculate frames and cue times without saving. |
| motion_preview | Return 1–4 PNGs in time order as requested. Positions are loop fractions. 1 wraps to 0. |
| motion_save | Write editable JSON and a face track for Night watch. |
| motion_playground | Copy the standalone offline HTML into the workspace. Load the saved JSON with Open project. |
| motion_render | Export scene A to MP4 with audio, JSON and an applicable matte. |
| motion_review | Measure a short local MP4, WebM, animated GIF or WebP. Returns a report for Review → Open analysis. |
| motion_status | Poll a render or review by job ID in the same server process. |

Start with `motion_catalog`. For custom artwork filter by `{"artwork":true}`. The keys `liquid` and `ink` select performances. Their transition equivalents are `transition-liquid` and `transition-ink`. Existing recipes store the primary group and raw id separately.

Pass the following to `motion_preview` for an avatar proof. Use the same request without positions for `motion_plan`, `motion_save` or `motion_render`. Respect preview-only requests. For other projects use the approved art and requested duration.

```json
{
  "scene": "night-watch",
  "settings": {"size":"512x512","duration":4,"fps":30,"camera":"locked","cues":[0.22,0.52,0.81]},
  "positions": [0,0.36,0.55,0.88]
}
```

Alternatively pass `projectFile` with a saved Studio JSON. Explicit settings override the file. If [scene A uses your artwork](../scripts/artwork.mjs), supply its workspace-relative PNG, JPEG or WebP path. If only B uses it, omit the image when rendering A. The project keeps the filename for B. The saved project embeds imported audio, not image bytes. An illustration with fixed artwork rejects a replacement. For bespoke rigs, use the skill scripts and check the resulting video with motion_review.

For long jobs poll `motion_status` with the returned job and optional waitSeconds (0–20). Wait for finished, inspect failed results and avoid duplicate submissions. One media job runs per server. The last 64 job records are session-local. Output folders persist under Motion MCP. Use the returned video path in `motion_review` with frames, seconds, audio and moving. For the example also pass its matte path and maxLuma 9. A finished review can have passed false. Report its errors and inspect the exported loop visually. Review saves full frame measurements even for a failed quality threshold.

## Install on another machine

Use Node 22.12+ and npm. Rendering needs FFmpeg with H.264 and AAC. Review uses Python with NumPy and Pillow, FFmpeg and FFprobe. Check the [runtime manifest](../scripts/mcp/package.json) and [lockfile](../scripts/mcp/package-lock.json). Run the PowerShell commands from the installed skill folder with the desired motion project as your working root in the workspace variable. Keep runtime packages outside the skill. Skip registration if the server is already configured.

```powershell
$workspace = (Resolve-Path -LiteralPath (Read-Host "Full path to your existing motion project") -ErrorAction Stop).Path
$runtime = Join-Path $HOME ".codex/motion-graphics-2d-runtime/2.2.0"
New-Item -ItemType Directory -Path $runtime -Force | Out-Null
Copy-Item -LiteralPath scripts/mcp/package.json,scripts/mcp/package-lock.json -Destination $runtime
npm ci --prefix $runtime --ignore-scripts --no-fund
if ($LASTEXITCODE -ne 0) { throw "Runtime setup failed" }
$server = (Resolve-Path scripts/mcp/server.mjs).Path
codex mcp add motion-graphics-2d -- (Get-Command node).Source $server --workspace $workspace --python (Get-Command python).Source --ffmpeg (Get-Command ffmpeg).Source --ffprobe (Get-Command ffprobe).Source
codex mcp get motion-graphics-2d
```

Start a fresh Codex session for tool discovery. To disconnect only this integration use `codex mcp remove motion-graphics-2d`. The [stdio entry point](../scripts/mcp/server.mjs) also accepts --runtime for a separate installation. Configure the workspace explicitly. The [file helpers](../scripts/mcp/workspace.mjs) check relative paths and canonical locations. The [media queue](../scripts/mcp/jobs.mjs) uses fixed programs and arguments. Work with trusted local media. The workspace check does not sandbox native decoders. Images returned by preview become part of the connected client conversation.
