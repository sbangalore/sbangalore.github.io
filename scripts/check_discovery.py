"""Check rendered author references on the public site."""
import json
from pathlib import Path
import re
import sys

root = Path(sys.argv[1])
profile = 'https://sbangalore.github.io/about/#sean-bangalore'
for slug, kind in [('engineering', 'WebPage'), ('markets/research/why-gpus-are-difficult-to-financialize', 'Article')]:
    html = (root / slug / 'index.html').read_text()
    graphs = [json.loads(s) for s in re.findall(r'<script type="application/ld\+json">(.*?)</script>', html, re.S)]
    assert any(g.get('@type') == kind and g.get('author', {}).get('@id') == profile for g in graphs), slug
    assert 'href="/about/"' in html
