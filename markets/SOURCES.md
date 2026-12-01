# Markets atlas sourcing

The atlas is a reviewed market map, not a live news feed. Collectors write leads to `.atlas/candidate_inbox.json`, which the site does not load. A weekly reviewer publishes narrowly defined factual changes on its own and queues everything else for a human.

## Evidence hierarchy

1. Primary institutional evidence: regulators, exchange rulebooks, official product documentation, filings, and release notes.
2. Research evidence: papers and working papers discovered through durable indexes, then checked at the publisher or repository.
3. Commercial evidence: official funding, acquisition, partnership, customer, and product announcements.
4. Usage evidence: repository activity, package adoption, volumes, and benchmark use.
5. Discovery leads: curated X accounts, newsletters, and publications. These can suggest a question but cannot establish a public claim alone.

## Promotion contract

Every new or materially changed public claim should include:

- a source URL;
- the date the source was observed;
- a source class;
- whether the source is primary or corroborating;
- the specific atlas implication;
- a confidence assessment when interpretation is involved.

Entity facts should be supported by primary evidence. Literature signals should link to the paper. Market-structure scores and unbuilt opportunities require at least one primary or research source plus an explicit explanation of the inference.

The source registry is [`sources.json`](sources.json). It defines collection endpoints, product lanes, authority, and promotion policy.

## Weekly review

Every Monday the workflow collects leads, then `scripts/review_atlas_candidates.py` has Claude check each new lead and the 20 least recently verified entries against the open web. Claude only proposes. `scripts/atlas_gate.py` decides what happens to each proposal:

| Outcome | When | Result |
|---|---|---|
| Published | A status change, rename, moved homepage, one-sentence note, new entry, compute launch-tracker event, or deal (an acquisition, funding round, IPO or debt financing from the last 60 days), where the cited page is the company's own domain or a primary registry (SEC, CFTC, Federal Register, BIS, the main wire services, GitHub, YC), the gate fetched that page itself, and the quoted passage and the entity's name are both on it. | Merged to `master` in a PR titled "Verified atlas updates". |
| Waits for review | The same kinds of edit when any check fails, anything over the per-run caps (12 changes, 3 new entries), and every judgment call: scores, verdicts, opportunity write-ups. | Draft PR "Atlas edits waiting for review". Unmerged items expire after 28 days. |
| Dropped | Unknown entries, values outside the taxonomy, duplicates. | Logged in `.atlas/review_log.json`. |

Quotes are matched on words only, against the page's visible text, its metadata and any text embedded in its scripts, so JavaScript-rendered sites can be checked. A re-check that finds nothing to change only needs the company's own page to name it; it then stamps `verified_at` and changes nothing else.

Automated edits never touch descriptions, segments, layers, scores, the research ledger or the opportunity lists. Each one stamps `verified_at` and appends its source. Entries added automatically carry `"is_new": true`.

Controls: repository variable `ATLAS_AUTO_MERGE=false` leaves the weekly PR open instead of merging it. `ATLAS_MAX_LEADS`, `ATLAS_RECHECK`, `ATLAS_MAX_AUTO` and `ATLAS_MAX_NEW` change the limits. Without the `ANTHROPIC_API_KEY` secret the review step is skipped and only collection runs.

## Page watches

Sources with `kind: "page_watch"` hash the visible text of a page (for example, a provider's resale or assignment terms). The first run records a baseline in `.atlas/page_state.json`; later runs add a "Changed:" candidate to the inbox when the text differs. A change is a prompt to re-read the page, not a claim.

## Compute lane

The compute map (`?map=compute`) has its own lane: exchange, regulator and provider feeds, OpenAlex, orchestration releases, and page watches on reservation and resale terms. Its analysis sections (lifecycle, capability matrix, prime-brokerage test, missing capabilities, launch tracker, discovery questions, decision record) live in `markets/data/compute/analysis.json`.

Each map's deal monitor lives under `deals` in `markets/data/<map>/analysis.json`. A deal whose target is not on the map publishes on its own only from a registry or wire release; otherwise it waits for review. The AI map's economic overlay is in the same file and is a stated judgement, not sourced data. Each map's demand view (`demand_waves`) is also there: its facts come from the deal monitor and the linked primary sources, and its "could be made easier" lines are hypotheses.
