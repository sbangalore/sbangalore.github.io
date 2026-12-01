"""Decide which reviewer proposals may publish without a human, and apply them.

The model proposes; this module decides. Nothing here calls the network or the model.
"""

from __future__ import annotations

import html
import re
import urllib.parse
from dataclasses import dataclass, field
from datetime import date, timedelta
from typing import Any

AUTO, REVIEW, SKIP = "auto", "review", "skip"

SOCIAL_HOSTS = {"x.com", "twitter.com", "reddit.com", "linkedin.com", "facebook.com", "youtube.com", "medium.com", "substack.com", "t.me"}
# Registries and wire services that carry the issuer's own words.
PRIMARY_HOSTS = {"sec.gov", "cftc.gov", "federalregister.gov", "bis.gov", "businesswire.com", "prnewswire.com", "globenewswire.com", "github.com", "ycombinator.com"}
TWO_PART_SUFFIXES = {"co.uk", "com.au", "co.jp", "com.sg", "co.in", "com.br"}
EVENT_KINDS = {"formation", "launch", "contract", "funding", "financing", "access", "regulatory"}
DEAL_KINDS = {"acquisition", "raise", "ipo", "debt"}
DEAL_STATUSES = {"announced", "closed", "pending"}
MAX_NOTE, MAX_BLURB, MIN_QUOTE, MAX_DEAL_FIELD = 240, 260, 20, 120
EVENT_WINDOW_DAYS = 60


@dataclass
class Verdict:
    tier: str
    reasons: list[str] = field(default_factory=list)
    op: dict[str, Any] | None = None


def site(url: str) -> str:
    """Registrable domain of a URL, e.g. https://investors.coreweave.com/x -> coreweave.com."""
    host = (urllib.parse.urlsplit(url).hostname or "").lower().removeprefix("www.")
    labels = host.split(".")
    if len(labels) >= 3 and ".".join(labels[-2:]) in TWO_PART_SUFFIXES:
        return ".".join(labels[-3:])
    return ".".join(labels[-2:])


def _norm(text: str) -> str:
    """Lowercase words only, so punctuation and tag-boundary spacing cannot break a match."""
    return re.sub(r"[\W_]+", " ", text.lower()).strip()


def page_text_from_html(document: str) -> str:
    """Everything a page says: visible text, metadata attributes, and text embedded in scripts."""
    attributes = " ".join(re.findall(r"""\b(?:content|alt|title)\s*=\s*["']([^"']{20,})["']""", document, flags=re.I))
    scripts = " ".join(re.findall(r"<script\b[^>]*>(.*?)</script>", document, flags=re.I | re.S))
    scripts = re.sub(r"\\u([0-9a-fA-F]{4})", lambda match: chr(int(match.group(1), 16)), scripts).replace("\\n", " ").replace("\\", "")
    visible = re.sub(r"<(script|style|noscript)\b.*?</\1>", " ", document, flags=re.I | re.S)
    return html.unescape(" ".join((re.sub(r"<[^>]+>", " ", visible), attributes, re.sub(r"<[^>]+>", " ", scripts))))


def quote_supported(quote: str, page_text: str) -> bool:
    """Every part of the quote (split at ellipses) appears on the page, and the parts are substantial."""
    parts = [_norm(part) for part in re.split(r"\.{3,}|…", quote)]
    parts = [part for part in parts if part]
    page = _norm(page_text)
    return bool(parts) and max(map(len, parts)) >= MIN_QUOTE and all(part in page for part in parts)


def _name_token(name: str) -> str:
    return _norm(re.sub(r"\(.*?\)", "", name)).split(" ")[0]


ABBREVIATIONS = {"inc", "corp", "co", "ltd", "llc", "st", "no", "vs", "approx", "jan", "feb", "mar", "apr", "jun", "jul", "aug", "sep", "sept", "oct", "nov", "dec"}


def _ends_sentence(head: str, end: int) -> bool:
    kept = head[: end + 1]
    last_word = re.split(r"[\s(]", kept[:-1])[-1].lower()
    is_abbreviation = head[end] == "." and (len(last_word) == 1 or "." in last_word or last_word in ABBREVIATIONS)
    return not is_abbreviation and kept.count("(") == kept.count(")")


def clip(text: str, limit: int) -> str:
    """Shorten to whole sentences within the limit, else to a clause, else to whole words with an ellipsis."""
    text = text.strip()
    if len(text) <= limit:
        return text
    head = text[:limit]
    ends = [match.start() for match in re.finditer(r"[.!?] ", head) if match.start() >= limit // 3 and _ends_sentence(head, match.start())]
    if ends:
        return head[: ends[-1] + 1]
    clause = head.rfind("; ")
    if clause >= limit // 3:
        return head[:clause] + "."
    return head[: limit - 1].rsplit(" ", 1)[0].rstrip(",;:") + "…"


def slugify(name: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-")


def _source_checks(proposal: dict[str, Any], subject_name: str, own_url: str, page_text: str | None, *, need_quote: bool = True) -> list[str]:
    """Reasons this source cannot support an unattended change (empty = it can)."""
    reasons = []
    url = proposal.get("source_url") or ""
    if not url.startswith("https://"):
        return ["source is not an https URL"]
    source_site = site(url)
    if source_site in SOCIAL_HOSTS:
        reasons.append("social source")
    elif source_site not in PRIMARY_HOSTS and source_site != site(own_url):
        reasons.append("source is not the company's own site or a primary registry")
    if page_text is None:
        reasons.append("source could not be fetched")
    else:
        if need_quote and not quote_supported(proposal.get("source_quote") or "", page_text):
            reasons.append("quote not found in fetched source")
        if _name_token(subject_name) not in _norm(page_text):
            reasons.append("entity name not found in fetched source")
    return reasons


def _keys(taxonomy: dict[str, Any], name: str) -> set[str]:
    return {item["key"] for item in taxonomy.get(name, [])}


def evaluate(proposal: dict[str, Any], *, map_key: str, entries: list[dict[str, Any]], taxonomy: dict[str, Any],
             events: list[dict[str, Any]], page_text: str | None, today: date, deals: list[dict[str, Any]] | None = None) -> Verdict:
    decision = proposal.get("decision")
    by_id = {entry["id"]: entry for entry in entries}
    source = {"title": (proposal.get("source_title") or proposal.get("source_url") or "")[:120], "url": proposal.get("source_url"),
              "provenance": "read", "observed_date": today.isoformat()}

    if decision == "needs_judgment":
        return Verdict(REVIEW, ["reviewer flagged a judgment call"], {"type": "note", "map": map_key, "entry_id": proposal.get("entry_id"), "note": proposal.get("judgment_note", "")})

    if decision in ("no_change", "update_entry"):
        entry = by_id.get(proposal.get("entry_id") or "")
        if not entry:
            return Verdict(SKIP, ["unknown entry id"])
        fields: dict[str, Any] = {}
        if decision == "update_entry":
            status, name, url = proposal.get("new_status"), (proposal.get("new_name") or "").strip(), (proposal.get("new_url") or "").strip()
            if status and status != entry.get("status", "active"):
                if status not in _keys(taxonomy, "statuses"):
                    return Verdict(SKIP, [f"status {status!r} not in taxonomy"])
                fields["status"] = status
            if name and name != entry["name"]:
                fields["name"] = name[:80]
            if url and url != entry["url"]:
                if not url.startswith("https://"):
                    return Verdict(SKIP, ["new url is not https"])
                fields["url"] = url
            note = (proposal.get("note") or "").strip()
            if note:
                fields["note"] = clip(note, MAX_NOTE)
            if not fields:
                decision = "no_change"
        op = {"type": "update_entry" if decision == "update_entry" else "verify_entry", "map": map_key, "entry_id": entry["id"], "fields": fields, "source": source}
        # A verification stamp changes no content, so the entity's own page naming it is enough.
        reasons = _source_checks(proposal, fields.get("name", entry["name"]), entry["url"], page_text, need_quote=decision != "no_change")
        if decision == "no_change":
            return Verdict(AUTO, [], op) if not reasons else Verdict(SKIP, reasons)
        return Verdict(REVIEW if reasons else AUTO, reasons, op)

    if decision == "add_entry":
        new = proposal.get("new_entry") or {}
        name, url = (new.get("name") or "").strip(), (new.get("url") or "").strip()
        entry_id = slugify(name)
        if not entry_id or not url.startswith("https://"):
            return Verdict(SKIP, ["new entry needs a name and https url"])
        if entry_id in by_id or any(_norm(e["name"]) == _norm(name) or site(e["url"]) == site(url) for e in entries):
            return Verdict(SKIP, ["entry already exists"])
        bad = [f"{kind} {value!r}" for kind, values, allowed in (
            ("segment", [new.get("segment")], _keys(taxonomy, "segments")),
            ("layer", new.get("layers") or [None], _keys(taxonomy, "layers")),
            ("asset", new.get("asset_classes") or [None], _keys(taxonomy, "asset_classes")),
            ("region", [new.get("region")], _keys(taxonomy, "regions")),
        ) for value in values if value not in allowed]
        if bad:
            return Verdict(SKIP, ["not in taxonomy: " + ", ".join(bad)])
        entry = {"id": entry_id, "name": name[:80], "url": url, "blurb": clip(new.get("blurb") or "", MAX_BLURB), "segment": new["segment"],
                 "layers": new["layers"], "asset_classes": new["asset_classes"], "region": new["region"], "access": [], "cost_tier": "enterprise",
                 "status": "active", "tags": ["auto-added"], "is_new": True, "added_at": today.isoformat(), "verified_at": today.isoformat(), "sources": [source]}
        if re.fullmatch(r"[A-Z]{2}", new.get("country") or ""):
            entry["country"] = new["country"]
        reasons = _source_checks(proposal, name, url, page_text)
        return Verdict(REVIEW if reasons else AUTO, reasons, {"type": "add_entry", "map": map_key, "entry": entry})

    if decision == "add_event":
        event = proposal.get("event") or {}
        if map_key != "compute":
            return Verdict(SKIP, ["only the compute map has a launch tracker"])
        try:
            when = date.fromisoformat(event.get("date") or "")
        except ValueError:
            return Verdict(SKIP, ["event date is not ISO"])
        if event.get("kind") not in EVENT_KINDS:
            return Verdict(SKIP, ["unknown event kind"])
        if any(existing.get("url") == proposal.get("source_url") for existing in events):
            return Verdict(SKIP, ["event already tracked"])
        entity = by_id.get(proposal.get("entry_id") or "")
        op = {"type": "add_event", "map": map_key, "event": {"date": when.isoformat(), "kind": event["kind"], "summary": clip(event.get("summary") or "", MAX_NOTE),
              "url": proposal.get("source_url"), "provenance": "Read", "entity": entity["id"] if entity else None}}
        reasons = _source_checks(proposal, entity["name"] if entity else (event.get("summary") or " "), entity["url"] if entity else proposal.get("source_url", ""), page_text)
        if when > today or when < today - timedelta(days=EVENT_WINDOW_DAYS):
            reasons.append("event date outside the recent window")
        return Verdict(REVIEW if reasons else AUTO, reasons, op)

    if decision == "add_deal":
        deal = proposal.get("deal") or {}
        target = (deal.get("target") or "").strip()
        try:
            when = date.fromisoformat(deal.get("date") or "")
        except ValueError:
            return Verdict(SKIP, ["deal date is not ISO"])
        if deal.get("kind") not in DEAL_KINDS or not target:
            return Verdict(SKIP, ["deal needs a known kind and a target"])
        if any(existing.get("url") == proposal.get("source_url") or (_norm(existing.get("target", "")), existing.get("kind")) == (_norm(target), deal["kind"])
               and abs((date.fromisoformat(existing["date"]) - when).days) <= EVENT_WINDOW_DAYS for existing in deals or []):
            return Verdict(SKIP, ["deal already tracked"])
        entity = by_id.get(proposal.get("entry_id") or "")
        text = lambda key: clip(deal.get(key) or "", MAX_DEAL_FIELD)
        op = {"type": "add_deal", "map": map_key, "deal": {
            "date": when.isoformat(), "kind": deal["kind"], "target": target[:80], "counterparty": text("counterparty"), "amount": text("amount"),
            "valuation": text("valuation"), "status": deal.get("status") if deal.get("status") in DEAL_STATUSES else "announced", "startup": bool(deal.get("startup")),
            "url": proposal.get("source_url"), "provenance": "Read", "entity": entity["id"] if entity else None}}
        # A target that is not on the map has no known site, so only a registry or wire release can vouch for it.
        reasons = _source_checks(proposal, target, entity["url"] if entity else "", page_text)
        if when > today or when < today - timedelta(days=EVENT_WINDOW_DAYS):
            reasons.append("deal date outside the recent window")
        return Verdict(REVIEW if reasons else AUTO, reasons, op)

    return Verdict(SKIP, [f"unknown decision {decision!r}"])


def cap_auto(verdicts: list[Verdict], *, max_changes: int, max_new_entries: int) -> None:
    """Demote auto verdicts beyond the per-run caps to review, in place. Verification stamps are free."""
    changes = new_entries = 0
    for verdict in verdicts:
        if verdict.tier != AUTO or verdict.op["type"] == "verify_entry":
            continue
        is_new = verdict.op["type"] == "add_entry"
        if changes >= max_changes or (is_new and new_entries >= max_new_entries):
            verdict.tier, verdict.reasons = REVIEW, ["over the per-run auto-publish cap"]
            continue
        changes += 1
        new_entries += is_new


def apply_op(op: dict[str, Any], *, entries: list[dict[str, Any]], events: list[dict[str, Any]], deals: list[dict[str, Any]] | None = None) -> None:
    kind = op["type"]
    if kind == "add_deal":
        deals.append(op["deal"])
    elif kind == "add_entry":
        entries.append(op["entry"])
    elif kind == "add_event":
        events.append(op["event"])
    elif kind in ("update_entry", "verify_entry"):
        entry = next(e for e in entries if e["id"] == op["entry_id"])
        fields = dict(op["fields"])
        note = fields.pop("note", None)
        if "name" in fields:
            note = f"Formerly {entry['name']}. {note or ''}".strip()
        entry.update(fields)
        if note:
            stamped = f"[{op['source']['observed_date']}] {note}"
            entry["notes"] = f"{entry['notes']} {stamped}" if entry.get("notes") else stamped
        entry["verified_at"] = op["source"]["observed_date"]
        sources = entry.setdefault("sources", [])
        if not any(existing.get("url") == op["source"]["url"] for existing in sources):
            sources.append(op["source"])
