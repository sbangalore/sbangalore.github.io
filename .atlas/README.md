# Atlas automation state

Nothing in this folder is loaded by the public site.

| File | Written by | Purpose |
|---|---|---|
| `candidate_inbox.json` | collector | This week's leads from feeds, paper indexes and page watches. |
| `page_state.json` | collector | Last-seen hash of each watched page. |
| `review_log.json` | reviewer | What was decided for each lead and each re-checked entry, with reasons. |
| `pending_review.json` | reviewer | Edits waiting for a human. Emptied by the review PR. |
| `last_review.md` | reviewer | Summary of the latest run; becomes the body of the auto-merged PR. |

See `markets/SOURCES.md` for what may publish without review.
