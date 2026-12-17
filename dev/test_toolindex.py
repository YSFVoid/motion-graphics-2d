"""Offline release and pull-request tests. All pushes go to a temporary bare repository."""
import hashlib
import io
import json
import os
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch
import zipfile

import toolindex as sync


def fixture(number):
    url = f"{sync.WEB}/releases/download/v{number}/{sync.SLUG}-v{number}.zip"
    preview = f"{sync.RAW}/v{number}/preview.webp"
    return {
        "id": sync.SLUG, "repository": sync.WEB, "version": number,
        "distribution": {"url": url, "label": f"Download v{number}"},
        "installation": [{"command": f"npx skills add {url}"},
                         {"url": f"{sync.WEB}/blob/v{number}/mcp.md"}],
        "documentation": f"{sync.WEB}/blob/v{number}/studio.md",
        "media": [{"url": preview, "alt": "A raven"}],
        "image": {"source": f"{sync.WEB}/blob/v{number}/mark.svg", "url": preview},
        "notes": ["Studio includes 52 scenes.", "Keep 2.2.0 in historical notes."],
        "contents": {"skills": 1, "mcp_tools": 8, "files": 58}
    }


COUNTS = {"scenes": 61, "files": 73, "mcp_tools": 9}


class ListingTests(unittest.TestCase):
    def test_versions_and_links(self):
        old = fixture("2.2.0")
        doc = json.loads(sync.render(old, "2.10.0", COUNTS))
        self.assertEqual(old["version"], "2.2.0")
        self.assertNotIn("v2.2.0", json.dumps(doc))
        self.assertEqual(doc["contents"], {"skills": 1, "mcp_tools": 9, "files": 73})
        self.assertEqual(doc["notes"], ["Studio includes 61 scenes.", old["notes"][1]])
        self.assertEqual(doc["media"][0]["alt"], "A raven")
        self.assertIn("/v2.10.0/motion-graphics-2d-v2.10.0.zip", doc["installation"][0]["command"])

    def test_invalid_input(self):
        for number in ["2.1.9", "2.3.0-rc.1", "1/2/3", "2.3.0\n", ""]:
            with self.subTest(number=number), self.assertRaises(ValueError):
                sync.render(fixture("2.2.0"), number, COUNTS)
        with self.assertRaises(ValueError):
            sync.render(fixture("2.2.0"), "2.3.0", dict(COUNTS, scenes=0))
        with self.assertRaises(ValueError):
            sync.inspect_package(b"abc", "2.3.0", "sha256:wrong")

    def test_release_metadata(self):
        release = {"tag_name": "v2.3.0", "assets": [], "draft": False, "prerelease": False}
        with patch.object(os, "environ", {"GITHUB_EVENT_NAME": "workflow_dispatch"}), \
                patch.object(sync, "api", return_value=release):
            with self.assertRaisesRegex(ValueError, "Upload"):
                sync.latest()
            release["prerelease"] = True
            with self.assertRaisesRegex(ValueError, "stable"):
                sync.latest()

    def test_package(self):
        data = io.BytesIO()
        with zipfile.ZipFile(data, "w") as z:
            for name in ("SKILL.md", "references/playground.html", "references/night-watch.json"):
                z.writestr(sync.SLUG + "/" + name, "example")
            z.writestr(sync.SLUG + "/scripts/project.mjs",
                       "export const version='2.3.0', scenes=new Map([['a',1],['b',2]])")
            z.writestr(sync.SLUG + "/scripts/mcp/server.mjs", "  tool('sample','Test')")
        payload = data.getvalue()
        digest = "sha256:" + hashlib.sha256(payload).hexdigest()
        self.assertEqual(sync.inspect_package(payload, "2.3.0", digest),
                         {"scenes": 2, "files": 5, "mcp_tools": 1})
        with self.assertRaisesRegex(ValueError, "Studio version"):
            sync.inspect_package(payload, "2.4.0", digest)


class PublishTests(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory(ignore_cleanup_errors=True)
        self.addCleanup(tmp.cleanup)
        root = Path(tmp.name)
        upstream, fork = root / "main", root / "fork.git"
        run = sync.run
        run("git", "init", "-b", "main", str(upstream))
        listing = upstream / sync.LISTING
        listing.parent.mkdir(parents=True)
        listing.write_text(json.dumps(fixture("2.2.0")), encoding="utf-8")
        run("git", "add", ".", cwd=upstream)
        run("git", "-c", "user.name=Tester", "-c", "user.email=test@example.com",
            "commit", "-m", "Initial listing", cwd=upstream)
        run("git", "clone", "--bare", str(upstream), str(fork))
        self.fork = fork
        self.catalog = root / "catalog"
        self.plan = {"version": "2.3.0", "counts": COUNTS, "digest": "test",
                     "sha256": hashlib.sha256(sync.render(fixture("2.2.0"), "2.3.0", COUNTS).encode()).hexdigest()}

        def local(*args, cwd=None):
            if args == ("gh", "api", "user"):
                return json.dumps({"login": sync.OWNER})
            self.assertEqual(args[0], "git")
            urls = {f"https://github.com/{sync.UPSTREAM}.git": upstream.as_uri(),
                    f"https://github.com/{sync.FORK}.git": fork.as_uri()}
            args = [urls.get(a, a) for a in args]
            self.assertFalse(any(a.startswith("https://") for a in args))
            return run("git", "-c", "protocol.allow=never", "-c", "protocol.file.allow=always",
                       *args[1:], cwd=cwd)

        self.enterContext(patch.object(os, "environ", {"GH_TOKEN": "offline"}))
        self.enterContext(patch.object(sync, "run", local))
        self.enterContext(patch.object(sync, "CATALOG", self.catalog))
        self.enterContext(patch.object(sync, "latest", return_value=("2.3.0", {"digest": "test"})))
        self.api = self.enterContext(patch.object(sync, "api"))

    def test_push_resume_and_deduplicate(self):
        result = {"html_url": "https://example.org/pull/1"}
        self.api.side_effect = [[], TimeoutError(), [], result, [result]]
        with self.assertRaises(TimeoutError):
            sync.publish(self.plan)
        ref = "refs/heads/update-motion-graphics-2d-v2.3.0"
        commit = sync.run("git", "rev-parse", ref, cwd=self.fork)
        self.assertEqual(sync.run("git", "diff", "--name-only", "main", ref, cwd=self.fork), sync.LISTING)
        with patch.object(sync, "CATALOG", self.catalog.with_name("retry")):
            sync.publish(self.plan)
        self.assertIn("head=YSFVoid:update-motion-graphics-2d-v2.3.0", self.api.call_args.args)
        self.assertIn("base=main", self.api.call_args.args)
        sync.publish(self.plan)
        self.assertEqual(self.api.call_count, 5)
        self.assertEqual(commit, sync.run("git", "rev-parse", ref, cwd=self.fork))

    def test_stale_or_changed(self):
        sync.publish(dict(self.plan, version="2.2.0"))
        with self.assertRaisesRegex(ValueError, "ZIP changed"):
            sync.publish(dict(self.plan, digest="different"))
        self.api.assert_not_called()
        self.api.return_value = []
        with self.assertRaisesRegex(ValueError, "Listing changed"):
            sync.publish(dict(self.plan, sha256="wrong"))
        self.assertEqual(self.api.call_count, 1)

    def test_missing_secret(self):
        with patch.object(os, "environ", {}), self.assertRaisesRegex(RuntimeError, "TOOLINDEX_TOKEN"):
            sync.publish(self.plan)
        self.api.assert_not_called()
