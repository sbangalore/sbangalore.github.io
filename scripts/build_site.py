#!/usr/bin/env python3
"""Build the personal site with reviewed research notes from Consensus."""
import argparse
import json
import os
from datetime import datetime
from pathlib import Path
import re
import shutil
import subprocess
import tempfile
from urllib.error import HTTPError, URLError
from urllib.parse import urlencode, urlsplit
from urllib.request import HTTPRedirectHandler, Request, build_opener

import yaml

ROOT = Path(__file__).resolve().parents[1]
NOTE_PATH = re.compile(r"/markets/research/([a-z0-9]+(?:-[a-z0-9]+)*)/")
FIELDS = ("title", "author", "description", "canonical_url", "body_markdown", "published_at")


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


def fetch_bundle(origin, workspace, piece_id, token):
    url = urlsplit(origin)
    local = url.hostname in {"127.0.0.1", "::1", "localhost"}
    if (url.scheme != "https" and not (url.scheme == "http" and local)) or (
        not url.hostname or url.username is not None or url.password is not None
        or url.path not in {"", "/"} or url.query or url.fragment
    ):
        raise ValueError("Expected an HTTPS API origin or an HTTP loopback origin")
    if not re.fullmatch(r"[A-Za-z0-9_-]+", piece_id):
        raise ValueError("Invalid Consensus piece ID")
    query = urlencode({"workspace_id": workspace})
    endpoint = f"{origin.rstrip('/')}/api/v1/content/pieces/{piece_id}/publication?{query}"
    headers = {"Accept": "application/json"}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    try:
        with build_opener(NoRedirect()).open(Request(endpoint, headers=headers), timeout=15) as response:
            bundle = json.load(response)
    except HTTPError as exc:
        raise ValueError(f"Consensus publication {piece_id} returned HTTP {exc.code}") from exc
    except URLError as exc:
        raise ValueError(f"Could not read Consensus publication {piece_id}: {exc.reason}") from exc
    if not isinstance(bundle, dict) or bundle.get("piece_id") != piece_id:
        raise ValueError(f"Unexpected bundle identity for Consensus piece {piece_id}")
    return bundle


def stage_note(source, bundle, site_origin):
    if bundle.get("schema_version") != "website_publication.v1":
        raise ValueError("Unsupported Consensus publication schema")
    for field in FIELDS:
        if not isinstance(bundle.get(field), str) or not bundle[field].strip():
            raise ValueError(f"Missing Consensus publication field: {field}")

    canonical = urlsplit(bundle["canonical_url"])
    path_match = NOTE_PATH.fullmatch(canonical.path)
    if not path_match or bundle["canonical_url"] != f"{site_origin}{canonical.path}":
        raise ValueError("Publication canonical must identify a research note on this site")
    slug = path_match[1]
    if bundle.get("slug") != slug:
        raise ValueError("Publication slug does not match its canonical route")
    timestamp = datetime.fromisoformat(bundle["published_at"])
    if timestamp.utcoffset() is None:
        raise ValueError("Publication timestamp must include a time zone")

    note = source / "markets" / "research" / f"{slug}.md"
    front = {}
    if note.exists():
        match = re.match(r"\A---\n(.*?)\n---\n", note.read_text(encoding="utf-8"), re.DOTALL)
        if match is None:
            raise ValueError(f"Expected Jekyll front matter in {note.name}")
        front = yaml.safe_load(match[1])
        if not isinstance(front, dict) or front.get("layout") != "note" or front.get("permalink") != canonical.path:
            raise ValueError(f"Publication would overwrite a different page: {note.name}")

    front.setdefault("date", timestamp.date().isoformat())
    front.setdefault("summary", bundle["description"])
    front.update(
        layout="note", permalink=canonical.path, title=bundle["title"], author=bundle["author"],
        description=bundle["description"], canonical_url=bundle["canonical_url"],
    )
    front.setdefault("article_published_at", front["date"])
    body = bundle["body_markdown"]
    note.write_text(
        f"---\n{yaml.safe_dump(front, sort_keys=False, allow_unicode=True)}---\n\n{body}\n",
        encoding="utf-8",
    )


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--api-origin", required=True)
    parser.add_argument("--workspace", default="consensus")
    parser.add_argument("--piece-id", action="append", required=True)
    parser.add_argument("--destination", type=Path, required=True)
    parser.add_argument("--jekyll", default="jekyll", help="Path to the Jekyll executable")
    parser.add_argument("--jekyll-config", type=Path, help="Optional additional Jekyll configuration")
    parser.add_argument("--indexable", action="store_true", help="Build release HTML locally")
    args = parser.parse_args()

    dest = args.destination.resolve()
    if dest.is_relative_to(ROOT):
        parser.error("Choose a destination outside the source checkout")
    if dest.exists() and (not dest.is_dir() or any(dest.iterdir())):
        parser.error("Choose an empty or new destination directory")
    config = yaml.safe_load((ROOT / "_config.yml").read_text(encoding="utf-8"))
    site_origin = config["url"].rstrip("/")
    token = os.environ.get("CONSENSUS_PORTAL_API_TOKEN")
    try:
        bundles = [fetch_bundle(args.api_origin, args.workspace, piece, token) for piece in args.piece_id]
        if len({bundle.get("slug") for bundle in bundles}) != len(bundles):
            raise ValueError("Multiple publication bundles use the same slug")
        dest.parent.mkdir(parents=True, exist_ok=True)
        with tempfile.TemporaryDirectory(prefix=".consensus-site-build-", dir=dest.parent) as directory:
            source = Path(directory) / "source"
            shutil.copytree(ROOT, source, ignore=shutil.ignore_patterns(
                ".git", ".github", ".bundle", ".jekyll-cache", ".jekyll-metadata",
                ".sass-cache", "_site", "node_modules", "__pycache__",
            ))
            for bundle in bundles:
                stage_note(source, bundle, site_origin)
            config_paths = [source / "_config.yml"]
            if args.jekyll_config:
                config_paths.append(args.jekyll_config.resolve())
            build_config = Path(directory) / "build.yml"
            build_config.write_text(yaml.safe_dump({"publication_preview": not args.indexable}), encoding="utf-8")
            config_paths.append(build_config)
            output = Path(directory) / "site"
            build_env = {**os.environ, "JEKYLL_ENV": "development"}
            build_env.pop("CONSENSUS_PORTAL_API_TOKEN", None)
            subprocess.run([
                args.jekyll, "build", "--source", str(source), "--destination", str(output),
                "--config", ",".join(map(str, config_paths)),
            ], check=True, env=build_env, cwd=source)
            output.rename(dest)
    except (ValueError, OSError, subprocess.CalledProcessError) as exc:
        parser.exit(1, f"Site build failed: {exc}\n")


if __name__ == "__main__":
    main()
