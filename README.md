# Sean Bangalore

[Sean Bangalore’s personal website](https://sbangalore.github.io/) publishes independent
research on investing, AI infrastructure, and capital allocation alongside his
engineering work.

- [Research archive](https://sbangalore.github.io/writing/)
- [Investment journal](https://sbangalore.github.io/writing/investment-journal/)
- [Infrastructure Atlas](https://sbangalore.github.io/atlas/)

## Research subscriptions

`/research.xml` lists dated research notes and the investment journal. Update
the journal’s front matter date when a substantive entry or review is added.
The original publication dates stay in the journal.

Set `newsletter_form_action` in `_config.yml` to the approved newsletter
provider’s public signup endpoint. The form posts an `email` field and the
provider handles confirmation, errors and unsubscribing. The form appears only
when the endpoint is configured. Verify with a test address before launch.
The Atom feed and social links work independently of the email provider.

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
