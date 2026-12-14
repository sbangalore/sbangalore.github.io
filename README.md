# Sean Bangalore

[Sean Bangalore’s personal website](https://sbangalore.github.io/) covers his
product-focused engineering work and independent research on infrastructure
pricing and packaging.

- **Baseten product work.** Sean leads customer-facing inference engineering
  and brings enterprise deployment needs into the product roadmap. His public
  examples cover safer model deployments, a customer evaluation for a media
  processing workload, and turning recurring customer feedback into product
  guidance. [Engineering at Baseten](https://sbangalore.github.io/engineering/#enterprise-inference)
- **GPU pricing research.** In *Why GPUs are difficult to financialize*, Sean
  examines how GPU rental indices can hedge reference prices and why a usable
  training cluster needs contract terms for capacity, interconnect, timing,
  and acceptance tests. [Read the research](https://sbangalore.github.io/markets/research/why-gpus-are-difficult-to-financialize/)

## Build with Consensus research notes

The site build reads an immutable `website_publication.v1` bundle from the
Consensus publication endpoint for each selected piece. Use a new or empty
output directory outside the checkout.

With Python 3.10+, PyYAML and Jekyll installed, point the build at the approved
Consensus API origin. For an authenticated API, provide
`CONSENSUS_PORTAL_API_TOKEN` in the build environment.

```sh
python3 scripts/build_site.py \
  --api-origin http://127.0.0.1:8400 \
  --workspace personal-site-preview \
  --piece-id "$CONSENSUS_PIECE_ID" \
  --destination /tmp/personal-site-preview
python3 -m http.server --bind 127.0.0.1 --directory /tmp/personal-site-preview 8800
```

Repeat `--piece-id` to include several approved notes. The build fails before
making an artifact if a selected bundle is unavailable, has the wrong schema,
or names a canonical outside this site's research routes. An existing note
keeps its editorial date, summary and Atlas links. The bundle supplies its
approved Markdown, title, author, canonical and description.

The default build emits `noindex, nofollow` and omits analytics and remote
fonts. `--indexable` creates release-shaped HTML locally. Neither mode pushes
source, modifies GitHub Pages settings or deploys the build.

To verify the handoff with the Consensus publication-readiness checkout, use
its Python environment with Playwright, Chromium, WebKit, and local PostgreSQL
available. The verifier boots a disposable API and PostgreSQL instance and
produces private and indexable builds. Use `--jekyll-config` if the local
Jekyll installation needs a plugin configuration override.

```sh
python scripts/verify_publication_build.py \
  --consensus /absolute/path/to/consensus \
  --jekyll "$(command -v jekyll)" \
  --output /tmp/consensus-site-verification
```
