"""Static serving: gzip, cache headers, robots.txt, SPA fallback."""

import pytest


@pytest.fixture()
def built(tmp_path, monkeypatch):
    """A tiny fake frontend build so the static routes exist."""
    (tmp_path / "assets").mkdir()
    (tmp_path / "assets" / "index-abc123.js").write_text("console.log('x');" * 200)
    (tmp_path / "index.html").write_text("<!doctype html><title>Bol-Register</title>" + " " * 2000)
    (tmp_path / "robots.txt").write_text("User-agent: *\nAllow: /\n")
    monkeypatch.setenv("STATIC_DIR", str(tmp_path))
    return tmp_path


def test_assets_gzipped_and_cached_for_a_year(built, client):
    r = client.get("/assets/index-abc123.js", headers={"Accept-Encoding": "gzip"})
    assert r.status_code == 200
    assert r.headers["content-encoding"] == "gzip"
    assert "immutable" in r.headers["cache-control"]


def test_page_is_revalidated(built, client):
    r = client.get("/anm", headers={"Accept-Encoding": "gzip"})
    assert r.status_code == 200
    assert r.headers["cache-control"] == "no-cache"
    assert "Bol-Register" in r.text


def test_robots_is_plain_text_not_the_spa(built, client):
    r = client.get("/robots.txt")
    assert r.status_code == 200
    assert r.headers["content-type"].startswith("text/plain")
    assert r.text.startswith("User-agent")


def test_api_json_is_gzipped(client):
    r = client.get("/api/anm/visits", headers={"Accept-Encoding": "gzip"})
    assert r.status_code == 200
    assert r.headers.get("content-encoding") == "gzip"
    assert isinstance(r.json(), list)


def test_missing_files_are_404_not_the_app_page(built, client):
    """Tools ask for llms.txt, sitemap.xml, .well-known/…json: our HTML must not pose as them."""
    for path in ("/llms.txt", "/sitemap.xml", "/.well-known/ard.json", "/assets/gone-abc.js"):
        r = client.get(path)
        assert r.status_code == 404 and "Bol-Register" not in r.text, path
    for route in ("/app/person/3", "/app/join/Ab_c-9xYz", "/anm"):  # app routes still get the page
        assert client.get(route).status_code == 200, route
