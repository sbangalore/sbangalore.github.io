#!/usr/bin/env python3
"""Exercise the site build against a disposable Consensus API and Postgres."""
import argparse
from contextlib import closing
from functools import partial
import hashlib
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import json
import os
from pathlib import Path
import socket
import subprocess
import sys
from threading import Thread
from time import monotonic, sleep
from unittest.mock import patch
from urllib.request import urlopen
import xml.etree.ElementTree as ET

from fastapi import FastAPI
from fastapi.testclient import TestClient
from playwright.sync_api import sync_playwright
import psycopg
import uvicorn
import yaml

ROOT = Path(__file__).resolve().parents[1]
SLUG = "why-gpus-are-difficult-to-financialize"
ROUTE = f"/markets/research/{SLUG}/"
TITLE = "Why GPUs are difficult to financialize"
WORKSPACE = "personal-site-preview"
EXPECTED_DESCRIPTION = (
    "Rental rates might jump before procurement. The cluster might also arrive late or have the "
    "wrong network topology. Standardized price exposure addresses the first risk."
)


def verify_html(site, canonical, screenshot=None):
    handler = partial(SimpleHTTPRequestHandler, directory=str(site))
    with ThreadingHTTPServer(("127.0.0.1", 0), handler) as server:
        thread = Thread(target=server.serve_forever, daemon=True)
        thread.start()
        origin = f"http://127.0.0.1:{server.server_port}"
        try:
            with sync_playwright() as pw:
                for browser_type, device in ((pw.chromium, {}), (pw.webkit, pw.devices["iPhone 13"])):
                    with closing(browser_type.launch()) as browser:
                        page = browser.new_page(**device)
                        page.route("**/*", lambda route: route.continue_()
                                   if route.request.url.startswith(origin + "/") else route.abort())
                        response = page.goto(origin + ROUTE, wait_until="networkidle")
                        assert response.status == 200
                        assert page.get_by_role("heading", name=TITLE, exact=True).count() == 1
                        assert page.locator("link[rel=canonical]").count() == 1
                        assert page.locator("link[rel=canonical]").get_attribute("href") == canonical
                        expected = {
                            "meta[name=description]": EXPECTED_DESCRIPTION,
                            "meta[property='og:description']": EXPECTED_DESCRIPTION,
                            "meta[name='twitter:description']": EXPECTED_DESCRIPTION,
                            "meta[property='og:title']": TITLE,
                            "meta[name='twitter:title']": TITLE,
                            "meta[property='og:url']": canonical,
                            "meta[property='og:type']": "article",
                            "meta[name=author]": "Sean Bangalore",
                        }
                        for selector, value in expected.items():
                            assert page.locator(selector).get_attribute("content") == value, selector
                        published = page.locator("meta[property='article:published_time']").get_attribute("content")
                        assert published.startswith("2026-12-12T")
                        robots = page.locator("meta[name=robots]")
                        if screenshot:
                            assert robots.get_attribute("content") == "noindex, nofollow"
                            assert page.locator("link[href*='fonts.googleapis.com']").count() == 0
                        else:
                            assert robots.count() == 0
                        assert page.locator("script[src*='googletagmanager'], script[src*='cloudflareinsights']").count() == 0
                        assert page.locator("article .prose h2").all_text_contents() == [
                            "What an index can standardize", "What a deliverable needs to specify",
                            "Where I would test standardization first",
                        ]
                        assert page.get_by_role("link", name="Explore the Compute Markets Atlas").get_attribute(
                            "href") == "/markets/?map=compute&view=research"
                        assert page.evaluate("document.documentElement.scrollWidth === window.innerWidth")
                        if screenshot and browser_type == pw.chromium:
                            page.screenshot(path=str(screenshot), full_page=True)
                        page.goto(origin + "/writing/")
                        assert page.get_by_role("link", name=TITLE, exact=True).get_attribute("href") == ROUTE
        finally:
            server.shutdown()
            thread.join()
    urls = ET.parse(site / "sitemap.xml").findall(".//{*}loc")
    assert [element.text for element in urls].count(canonical) == 1


def exercise(args):
    sys.path.insert(0, str(args.consensus.resolve()))
    from infra.portal.admin import common
    from infra.portal.admin.routes_content_studio import router
    from infra.research.content_studio import ensure_schema
    from tests.test_shared_listener_postgres import temporary_postgres

    app = FastAPI()
    app.include_router(router)
    raw = (ROOT / "markets" / "research" / f"{SLUG}.md").read_text(encoding="utf-8")
    _, front, body = raw.split("---", 2)
    front = yaml.safe_load(front)
    body = body.strip()
    canonical = "https://sbangalore.github.io" + ROUTE
    args.output.mkdir(parents=True, exist_ok=True)
    env = os.environ.copy()
    env.pop("CONSENSUS_PORTAL_API_TOKEN", None)

    with temporary_postgres() as dsn, socket.socket() as listener:
        connection_settings = {**dsn, "autocommit": False}
        with psycopg.connect(**connection_settings) as conn:
            ensure_schema(conn)
        listener.bind(("127.0.0.1", 0))
        origin = f"http://127.0.0.1:{listener.getsockname()[1]}"
        server = uvicorn.Server(uvicorn.Config(app, log_level="error", lifespan="off"))
        thread = Thread(target=server.run, kwargs={"sockets": [listener]}, daemon=True)
        with patch.object(common, "_ops_connect", partial(psycopg.connect, **connection_settings)):
            thread.start()
            try:
                deadline = monotonic() + 10
                while not server.started and thread.is_alive() and monotonic() < deadline:
                    sleep(0.02)
                assert server.started, "Local Consensus API did not start"
                with TestClient(app) as client:
                    def post(path, fields, **params):
                        result = client.post(path, json=fields, params=params)
                        assert result.status_code == 200, result.text
                        return result.json()

                    piece = post("/api/v1/content/pieces", {
                        "slug": SLUG, "property_id": WORKSPACE, "title": TITLE, "published_url": canonical,
                        "intent": "analysis", "author": "Sean Bangalore", "target_query": "gpu financialization",
                        "thesis": front["summary"], "lede": EXPECTED_DESCRIPTION, "body": body,
                    }, workspace_id=WORKSPACE)
                    path = "/api/v1/content/pieces/" + piece["piece_id"]
                    command = [
                        sys.executable, str(ROOT / "scripts/build_site.py"), "--api-origin", origin,
                        "--piece-id", piece["piece_id"], "--jekyll", str(args.jekyll),
                    ]
                    if args.jekyll_config:
                        command += ["--jekyll-config", str(args.jekyll_config)]

                    def build(name, workspace=WORKSPACE, indexable=False):
                        options = ["--indexable"] if indexable else []
                        return subprocess.run(command + [
                            "--workspace", workspace, "--destination", str(args.output / name), *options,
                        ], env=env, text=True, capture_output=True, timeout=120)

                    denied = build("draft")
                    assert denied.returncode and "HTTP 404" in denied.stderr
                    assert not (args.output / "draft").exists()
                    post(path + "/claims", {
                        "claim_text": "CME uses H100 and B200 hourly rental indices and a 730 GPU-hour contract.",
                        "provenance": "reported",
                        "source_url": "https://www.cmegroup.com/markets/energy/power/compute-futures.html",
                        "source_title": "CME Compute futures specifications",
                    })
                    post(path + "/evidence", {
                        "kind": "teardown", "is_original": True, "artifact_ref": canonical,
                        "description": "Original contract analysis and comparison of two cluster offers.",
                    })
                    for stage in ("brief", "draft", "review"):
                        post(path + "/advance", {"stage": stage})
                    review = client.get(path + "/review", params={"workspace_id": WORKSPACE}).json()
                    assert review["website_ready"], review
                    post(path + "/advance", {"stage": "published"})
                    with urlopen(f"{origin}{path}/publication?workspace_id={WORKSPACE}", timeout=10) as response:
                        bundle = json.load(response)
                    assert bundle["body_markdown"] == body
                    for name, indexable in (("site", False), ("release-check", True)):
                        result = build(name, indexable=indexable)
                        assert result.returncode == 0, result.stdout + result.stderr
                    denied = build("wrong-workspace", workspace="other")
                    assert denied.returncode and "HTTP 404" in denied.stderr
                    assert not (args.output / "wrong-workspace").exists()
                    post(path + "/advance", {"stage": "published"})
                    assert client.get(path + "/publication", params={"workspace_id": WORKSPACE}).json() == bundle
            finally:
                server.should_exit = True
                thread.join(timeout=10)

    verify_html(args.output / "site", canonical, args.output / "private-preview.png")
    verify_html(args.output / "release-check", canonical)
    receipt = {
        "title": TITLE, "canonical": canonical, "description": EXPECTED_DESCRIPTION,
        "approved_body_sha256": hashlib.sha256(body.encode()).hexdigest(),
        "passed_checks": [
            "Draft and wrong-workspace builds return 404 without writing output",
            "Real Consensus API commits the reviewed bundle to disposable PostgreSQL",
            "First HTTP read returns the approved Markdown and publish retry leaves it unchanged",
            "Private and indexable builds succeed locally",
            "Chromium and iPhone WebKit verify metadata, layout, Writing and sitemap",
            "Private preview has noindex and emits no analytics",
        ],
        "preview_only": True,
    }
    (args.output / "receipt.json").write_text(json.dumps(receipt, indent=2) + "\n", encoding="utf-8")
    print(json.dumps(receipt, indent=2))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--consensus", type=Path, required=True)
    parser.add_argument("--output", type=lambda value: Path(value).resolve(), required=True)
    parser.add_argument("--jekyll", type=lambda value: Path(value).resolve(), required=True)
    parser.add_argument("--jekyll-config", type=lambda value: Path(value).resolve())
    exercise(parser.parse_args())
