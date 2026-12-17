"""Prepare a ToolIndex listing without write access, then publish the checked change."""
import argparse
import hashlib
import io
import json
import os
from pathlib import Path
import re
import subprocess
import tempfile
from urllib.request import urlopen
import zipfile

OWNER = "YSFVoid"
SLUG = "motion-graphics-2d"
SOURCE = f"{OWNER}/{SLUG}"
UPSTREAM = "OpenRootdev/toolindex"
FORK = f"{OWNER}/toolindex"
WEB = f"https://github.com/{SOURCE}"
RAW = f"https://raw.githubusercontent.com/{SOURCE}"
LISTING = f"data/listings/{SLUG}.json"
CATALOG = Path("catalog")
VERSION = r"(?:0|[1-9][0-9]*)\.(?:0|[1-9][0-9]*)\.(?:0|[1-9][0-9]*)"


def run(*args, cwd=None):
    return subprocess.check_output(args, cwd=cwd, text=True, encoding="utf-8", timeout=100).strip()


def api(path, *args):
    return json.loads(run("gh", "api", f"repos/{path}", *args))


def git(*args):
    return run("git", *args, cwd=CATALOG)


def version(value):
    if not re.fullmatch(VERSION, value):
        raise ValueError("Expected a stable x.y.z version")
    return tuple(map(int, value.split(".")))


def latest():
    release = api(f"{SOURCE}/releases/latest")
    tag = release["tag_name"]
    if release["draft"] or release["prerelease"] or not tag.startswith("v"):
        raise ValueError("Expected a published stable release tagged vX.Y.Z")
    version(tag[1:])
    if os.environ.get("GITHUB_EVENT_NAME") == "release":
        event = json.loads(Path(os.environ["GITHUB_EVENT_PATH"]).read_text(encoding="utf-8"))
        published = event["release"]["tag_name"]
        if published != tag and version(published.removeprefix("v")) > version(tag[1:]):
            raise ValueError(f"GitHub still reports {tag} as latest. Rerun when {published} is latest.")
    name = f"{SLUG}-{tag}.zip"
    url = f"{WEB}/releases/download/{tag}/{name}"
    for asset in release["assets"]:
        if asset["browser_download_url"] == url and asset["state"] == "uploaded":
            return tag[1:], asset
    raise ValueError(f"Upload {name} and rerun the workflow")


def inspect_package(data, number, digest):
    if "sha256:" + hashlib.sha256(data).hexdigest() != digest:
        raise ValueError("Release ZIP does not match GitHub's SHA-256")
    with zipfile.ZipFile(io.BytesIO(data)) as archive:
        files = [p for p in archive.namelist() if not p.endswith("/")]
        if len(files) != len(set(files)) or archive.testzip() is not None:
            raise ValueError("Duplicate or corrupt ZIP entries")
        for name in ("SKILL.md", "references/playground.html", "references/night-watch.json"):
            archive.getinfo(f"{SLUG}/{name}")
        server = archive.read(f"{SLUG}/scripts/mcp/server.mjs").decode()
        tools = re.findall(r"""^\s*tool\(\s*["']([a-z_0-9]+)["']""", server, re.M)
        if not tools or len(set(tools)) != len(tools):
            raise ValueError("Check the MCP tool registrations")
        # Count the actual Studio map in the read-only job, without extracting arbitrary paths.
        with tempfile.TemporaryDirectory() as tmp:
            for entry in files:
                if re.fullmatch(rf"{SLUG}/scripts/[a-zA-Z0-9_.-]+\.mjs", entry):
                    Path(tmp, Path(entry).name).write_bytes(archive.read(entry))
            code = ("import {version, scenes} from './project.mjs';"
                    "console.log(JSON.stringify([version, scenes.size]))")
            result = subprocess.check_output(
                ["node", "--input-type=module", "-e", code], cwd=tmp, timeout=20,
                env={"PATH": os.environ["PATH"]}, text=True)
        studio, scenes = json.loads(result)
        if studio != number or not scenes:
            raise ValueError("Studio version or scene count does not match the release")
        return {"scenes": scenes, "mcp_tools": len(tools), "files": len(files)}


def render(listing, number, counts):
    if listing["id"] != SLUG or listing["repository"] != WEB:
        raise ValueError("Unexpected ToolIndex entry")
    old = listing["version"]
    if version(number) < version(old):
        raise ValueError("Refusing to downgrade ToolIndex")
    if any(type(counts[key]) is not int or counts[key] <= 0 for key in ("scenes", "mcp_tools", "files")):
        raise ValueError("Expected positive release counts")
    # Preserve the maintainer's text and unrelated numbers.
    doc = json.loads(json.dumps(listing).replace(f"v{old}/", f"v{number}/")
                     .replace(f"{SLUG}-v{old}.zip", f"{SLUG}-v{number}.zip"))
    doc["version"] = number
    dist = doc["distribution"]
    dist["label"] = dist["label"].replace(f"v{old}", f"v{number}")
    download = f"{WEB}/releases/download/v{number}/{SLUG}-v{number}.zip"
    if dist["url"] != download or not any(
        step.get("command") == f"npx skills add {download}" for step in doc["installation"]
    ):
        raise ValueError("Check the release download and installation command")
    doc["contents"].update(files=counts["files"], mcp_tools=counts["mcp_tools"])
    doc["notes"] = [re.sub(r"\b[0-9]+ scenes\b", f"{counts['scenes']} scenes", note)
                    for note in doc["notes"]]
    return json.dumps(doc, ensure_ascii=False, indent=2) + "\n"


def check_links(doc, number):
    links = {doc["documentation"], doc["image"]["url"], doc["image"]["source"]}
    links.update(item["url"] for item in doc["media"])
    links.update(item["url"] for item in doc["installation"] if "url" in item)
    for url in sorted(links):
        raw = url.replace(f"{WEB}/blob/", f"{RAW}/")
        if not raw.startswith(f"{RAW}/v{number}/"):
            raise ValueError("Check the versioned documentation and media links")
        with urlopen(raw, timeout=30) as response:
            if not response.read(1):
                raise ValueError(f"Empty file at {url}")


def prepare():
    number, asset = latest()
    with urlopen(asset["browser_download_url"], timeout=75) as response:
        counts = inspect_package(response.read(), number, asset["digest"])
    run("git", "clone", "--quiet", "--depth=1", "--branch=main",
        f"https://github.com/{UPSTREAM}.git", str(CATALOG))
    path = CATALOG / LISTING
    current = json.loads(path.read_text(encoding="utf-8"))
    listing = render(current, number, counts)
    check_links(json.loads(listing), number)
    print(f"Verified release v{number}, {counts}")
    if version(number) == version(current["version"]):
        print("ToolIndex already lists this version. No pull request needed.")
        return
    path.write_bytes(listing.encode())
    plan = {"version": number, "counts": counts, "digest": asset["digest"],
            "sha256": hashlib.sha256(listing.encode()).hexdigest()}
    print(git("diff", "--", LISTING))
    if os.environ.get("GITHUB_OUTPUT"):
        with open(os.environ["GITHUB_OUTPUT"], "a", encoding="utf-8") as out:
            print("plan=" + json.dumps(plan), file=out)


def publish(plan):
    if not os.environ.get("GH_TOKEN"):
        raise RuntimeError("Add TOOLINDEX_TOKEN to Actions secrets, then rerun the publish job")
    number, asset = latest()
    if plan["version"] != number:
        print("A different release is now latest. Skipping the stale run.")
        return
    if plan["digest"] != asset["digest"]:
        raise ValueError("Release ZIP changed after validation. Run the workflow again.")
    if json.loads(run("gh", "api", "user"))["login"] != OWNER:
        raise ValueError(f"TOOLINDEX_TOKEN must belong to {OWNER}")
    branch = f"update-{SLUG}-v{number}"
    head = f"{OWNER}:{branch}"
    pulls = api(f"{UPSTREAM}/pulls?state=all&base=main&head={head}")
    if pulls:
        print(f"Already submitted: {pulls[0]['html_url']}")
        return
    run("git", "clone", "--quiet", "--depth=1", "--branch=main",
        f"https://github.com/{UPSTREAM}.git", str(CATALOG))
    path = CATALOG / LISTING
    if path.is_symlink() or not path.resolve().is_relative_to(CATALOG.resolve()):
        raise ValueError("Invalid listing path")
    current = json.loads(path.read_text(encoding="utf-8"))
    if version(number) <= version(current["version"]):
        print("ToolIndex is already current.")
        return
    listing = render(current, number, plan["counts"])
    if hashlib.sha256(listing.encode()).hexdigest() != plan["sha256"]:
        raise ValueError("Listing changed since validation. Run the workflow again.")
    fork = f"https://github.com/{FORK}.git"
    ref = f"refs/heads/{branch}"
    if git("ls-remote", "--heads", fork, ref):
        # Recover if the branch was pushed but the PR request failed.
        git("fetch", "--unshallow", "origin", "main")
        git("fetch", fork, ref)
        if (git("diff", "--name-only", "FETCH_HEAD^", "FETCH_HEAD") != LISTING or
                git("show", f"FETCH_HEAD:{LISTING}") != listing.strip() or
                len(git("rev-list", "--parents", "-n", "1", "FETCH_HEAD").split()) != 2):
            raise ValueError("Existing branch has unexpected changes. Check it manually.")
        git("merge-base", "--is-ancestor", "FETCH_HEAD^", "HEAD")
    else:
        path.write_bytes(listing.encode())
        git("add", "--", LISTING)
        if git("diff", "--cached", "--name-only") != LISTING:
            raise ValueError("Expected a single listing change")
        git("-c", f"user.name={OWNER}", "-c", f"user.email=215331000+{OWNER}@users.noreply.github.com",
            "commit", "-m", f"Update Motion Graphics 2D to v{number}")
        git("-c", "credential.helper=", "-c", "credential.helper=!gh auth git-credential",
            "push", fork, f"HEAD:{ref}")
    counts = plan["counts"]
    body = (f"I maintain [Motion Graphics 2D]({WEB}). This updates the existing listing "
            f"to [v{number}]({WEB}/releases/tag/v{number}).\n\n"
            f"The release contains {counts['scenes']} Studio scenes, {counts['mcp_tools']} "
            f"MCP tools and {counts['files']} files.\n\n"
            f"- [x] Changed only `{LISTING}`.\n"
            "- [x] Verified the release ZIP, documentation and preview links.\n"
            "- [x] Ran the ToolIndex catalog validator.\n\n"
            f"ZIP digest: `{asset['digest']}`")
    result = api(f"{UPSTREAM}/pulls", "--method", "POST", "-f", f"head={head}", "-f", "base=main",
                 "-f", f"title=Update Motion Graphics 2D to v{number}", "-f", f"body={body}")
    print(result["html_url"])


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("operation", choices=("check", "publish"))
    if parser.parse_args().operation == "check":
        prepare()
    else:
        publish(json.loads(os.environ["PLAN"]))
