import copy
import sys
import unittest
from datetime import date
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import atlas_gate as gate

TODAY = date(2026, 12, 1)
TAXONOMY = {
    "segments": [{"key": "gpu_clouds"}], "layers": [{"key": "venue_liquidity"}], "asset_classes": [{"key": "hopper"}],
    "regions": [{"key": "americas"}], "statuses": [{"key": "active"}, {"key": "acquired"}, {"key": "defunct"}],
}
ACME = {"id": "acme", "name": "Acme Compute", "url": "https://acme.example", "blurb": "Original blurb.", "segment": "gpu_clouds", "status": "active"}
PAGE = "Press release. Acme Compute has been acquired by Globex Corporation in an all-cash deal. Contact us."
QUOTE = "Acme Compute has been acquired by Globex Corporation"


def proposal(**overrides):
    base = {"decision": "update_entry", "entry_id": "acme", "new_status": "acquired", "new_name": "", "new_url": "", "note": "",
            "source_url": "https://acme.example/news/acquired", "source_title": "Acme news", "source_quote": QUOTE, "judgment_note": ""}
    return {**base, **overrides}


def judge(prop, *, page=PAGE, entries=None, events=None, deals=None, map_key="compute"):
    return gate.evaluate(prop, map_key=map_key, entries=entries if entries is not None else [copy.deepcopy(ACME)], taxonomy=TAXONOMY,
                         events=events or [], deals=deals, page_text=page, today=TODAY)


def deal_proposal(**overrides):
    deal = {"date": "2026-11-20", "kind": "acquisition", "target": "Acme Compute", "counterparty": "Globex Corporation", "amount": "", "valuation": "",
            "status": "closed", "startup": True, **overrides.pop("deal", {})}
    return proposal(decision="add_deal", new_status="", deal=deal, **overrides)


class SourceRules(unittest.TestCase):
    def test_own_site_with_matching_quote_publishes(self):
        self.assertEqual(judge(proposal()).tier, gate.AUTO)

    def test_investor_subdomain_counts_as_own_site(self):
        self.assertEqual(judge(proposal(source_url="https://investors.acme.example/pr/1")).tier, gate.AUTO)

    def test_regulator_and_wire_service_count_as_primary(self):
        for url in ("https://www.sec.gov/Archives/x.htm", "https://www.businesswire.com/news/home/1/en"):
            self.assertEqual(judge(proposal(source_url=url)).tier, gate.AUTO, url)

    def test_quote_absent_from_page_waits_for_review(self):
        verdict = judge(proposal(source_quote="Acme Compute has been acquired by Initech Holdings"))
        self.assertEqual(verdict.tier, gate.REVIEW)

    def test_short_quote_is_not_evidence(self):
        self.assertEqual(judge(proposal(source_quote="acquired")).tier, gate.REVIEW)

    def test_trade_press_waits_for_review(self):
        self.assertEqual(judge(proposal(source_url="https://technews.example/acme-acquired")).tier, gate.REVIEW)

    def test_social_source_waits_for_review(self):
        self.assertEqual(judge(proposal(source_url="https://x.com/acme/status/1")).tier, gate.REVIEW)

    def test_unfetchable_source_waits_for_review(self):
        self.assertEqual(judge(proposal(), page=None).tier, gate.REVIEW)

    def test_page_about_another_company_waits_for_review(self):
        page = "Initech has been acquired by Globex Corporation in an all-cash deal, the company said."
        verdict = judge(proposal(source_quote="has been acquired by Globex Corporation in an all-cash deal"), page=page)
        self.assertEqual(verdict.tier, gate.REVIEW)

    def test_http_source_is_rejected(self):
        self.assertEqual(judge(proposal(source_url="http://acme.example/news")).tier, gate.REVIEW)


class UpdateRules(unittest.TestCase):
    def test_status_outside_taxonomy_is_dropped(self):
        self.assertEqual(judge(proposal(new_status="bankrupt")).tier, gate.SKIP)

    def test_unknown_entry_is_dropped(self):
        self.assertEqual(judge(proposal(entry_id="nope")).tier, gate.SKIP)

    def test_applied_update_changes_only_allowed_fields(self):
        entries = [copy.deepcopy(ACME)]
        verdict = judge(proposal(note="Acquired by Globex."), entries=entries)
        gate.apply_op(verdict.op, entries=entries, events=[])
        entry = entries[0]
        self.assertEqual(entry["status"], "acquired")
        self.assertEqual(entry["blurb"], "Original blurb.")
        self.assertEqual(entry["segment"], "gpu_clouds")
        self.assertEqual(entry["verified_at"], "2026-12-01")
        self.assertIn("[2026-12-01] Acquired by Globex.", entry["notes"])
        self.assertEqual(entry["sources"][0]["url"], "https://acme.example/news/acquired")

    def test_rename_keeps_the_old_name_in_notes(self):
        entries = [copy.deepcopy(ACME)]
        page = "Acme Compute is now Apex Cloud. Apex Cloud will continue to serve customers."
        verdict = judge(proposal(new_status="", new_name="Apex Cloud", source_quote="Acme Compute is now Apex Cloud"), page=page, entries=entries)
        self.assertEqual(verdict.tier, gate.AUTO)
        gate.apply_op(verdict.op, entries=entries, events=[])
        self.assertEqual(entries[0]["name"], "Apex Cloud")
        self.assertIn("Formerly Acme Compute", entries[0]["notes"])

    def test_verified_unchanged_entry_only_gets_a_stamp(self):
        entries = [copy.deepcopy(ACME)]
        verdict = judge(proposal(decision="no_change", new_status=""), entries=entries)
        self.assertEqual((verdict.tier, verdict.op["type"]), (gate.AUTO, "verify_entry"))
        gate.apply_op(verdict.op, entries=entries, events=[])
        self.assertEqual(entries[0]["status"], "active")
        self.assertEqual(entries[0]["verified_at"], "2026-12-01")

    def test_own_page_naming_the_entity_is_enough_for_a_stamp(self):
        entries = [copy.deepcopy(ACME)]
        prop = proposal(decision="no_change", new_status="", source_url="https://acme.example/", source_quote="a sentence that is not on the page at all")
        verdict = judge(prop, page="Acme Compute. GPU cloud.", entries=entries)
        self.assertEqual((verdict.tier, verdict.op["type"]), (gate.AUTO, "verify_entry"))

    def test_stamp_needs_the_entity_named_on_its_own_site(self):
        prop = proposal(decision="no_change", new_status="", source_url="https://acme.example/")
        self.assertEqual(judge(prop, page="Domain for sale.").tier, gate.SKIP)
        prop["source_url"] = "https://technews.example/acme"
        self.assertEqual(judge(prop).tier, gate.SKIP)

    def test_a_change_still_needs_its_quote(self):
        prop = proposal(source_quote="a sentence that is not on the page at all")
        self.assertEqual(judge(prop).tier, gate.REVIEW)

    def test_unverifiable_no_change_is_dropped_not_stamped(self):
        self.assertEqual(judge(proposal(decision="no_change", new_status=""), page=None).tier, gate.SKIP)

    def test_judgment_calls_never_publish(self):
        verdict = judge(proposal(decision="needs_judgment", judgment_note="Score looks stale."))
        self.assertEqual((verdict.tier, verdict.op["type"]), (gate.REVIEW, "note"))


NEW = {"name": "Nimbus GPU", "url": "https://nimbus.example", "blurb": "GPU cloud.", "segment": "gpu_clouds", "layers": ["venue_liquidity"],
       "asset_classes": ["hopper"], "region": "americas", "country": "US"}
NEW_PAGE = "Nimbus GPU launches on-demand H100 clusters for AI teams today."


def new_entry(**overrides):
    return proposal(decision="add_entry", entry_id="", new_status="", new_entry={**NEW, **overrides}, source_url="https://nimbus.example/launch",
                    source_quote="Nimbus GPU launches on-demand H100 clusters")


class AddEntryRules(unittest.TestCase):
    def test_valid_new_entry_publishes_flagged_as_new(self):
        verdict = judge(new_entry(), page=NEW_PAGE)
        self.assertEqual(verdict.tier, gate.AUTO)
        self.assertTrue(verdict.op["entry"]["is_new"])
        self.assertEqual(verdict.op["entry"]["added_at"], TODAY.isoformat())
        self.assertEqual(verdict.op["entry"]["id"], "nimbus-gpu")

    def test_segment_outside_taxonomy_is_dropped(self):
        self.assertEqual(judge(new_entry(segment="made_up"), page=NEW_PAGE).tier, gate.SKIP)

    def test_duplicate_by_domain_is_dropped(self):
        self.assertEqual(judge(new_entry(name="Acme Two", url="https://www.acme.example/cloud"), page=NEW_PAGE).tier, gate.SKIP)

    def test_new_entry_sourced_from_elsewhere_waits_for_review(self):
        prop = new_entry()
        prop["source_url"] = "https://technews.example/nimbus"
        self.assertEqual(judge(prop, page=NEW_PAGE).tier, gate.REVIEW)


def event(day="2026-11-20", **overrides):
    return proposal(decision="add_event", new_status="", event={"date": day, "kind": "funding", "summary": "Acme raises a round."},
                    source_quote=QUOTE, **overrides)


class EventRules(unittest.TestCase):
    def test_recent_sourced_event_publishes(self):
        verdict = judge(event())
        self.assertEqual(verdict.tier, gate.AUTO)
        self.assertEqual(verdict.op["event"]["entity"], "acme")

    def test_future_and_old_events_wait_for_review(self):
        for day in ("2026-12-05", "2026-08-01"):
            self.assertEqual(judge(event(day)).tier, gate.REVIEW, day)

    def test_already_tracked_url_is_dropped(self):
        self.assertEqual(judge(event(), events=[{"url": "https://acme.example/news/acquired"}]).tier, gate.SKIP)

    def test_events_only_exist_on_the_compute_map(self):
        self.assertEqual(judge(event(), map_key="finance").tier, gate.SKIP)

    def test_unknown_kind_is_dropped(self):
        prop = event()
        prop["event"]["kind"] = "rumor"
        self.assertEqual(judge(prop).tier, gate.SKIP)


class Caps(unittest.TestCase):
    def test_changes_beyond_the_cap_wait_for_review(self):
        verdicts = [judge(proposal()) for _ in range(4)]
        gate.cap_auto(verdicts, max_changes=3, max_new_entries=3)
        self.assertEqual([v.tier for v in verdicts], [gate.AUTO] * 3 + [gate.REVIEW])

    def test_new_entries_have_their_own_lower_cap(self):
        verdicts = []
        for n in range(3):
            prop = new_entry(name=f"Nimbus{n} GPU", url=f"https://nimbus{n}.example")
            prop["source_url"] = f"https://nimbus{n}.example/launch"
            prop["source_quote"] = f"Nimbus{n} GPU launches on-demand H100 clusters"
            verdicts.append(judge(prop, page=NEW_PAGE.replace("Nimbus GPU", f"Nimbus{n} GPU")))
        gate.cap_auto(verdicts, max_changes=10, max_new_entries=2)
        self.assertEqual([v.tier for v in verdicts], [gate.AUTO, gate.AUTO, gate.REVIEW])

    def test_verification_stamps_do_not_use_the_cap(self):
        verdicts = [judge(proposal(decision="no_change", new_status="")) for _ in range(5)] + [judge(proposal())]
        gate.cap_auto(verdicts, max_changes=1, max_new_entries=0)
        self.assertTrue(all(v.tier == gate.AUTO for v in verdicts))


class Helpers(unittest.TestCase):
    def test_site_reduces_to_registrable_domain(self):
        self.assertEqual(gate.site("https://investors.coreweave.com/news/x"), "coreweave.com")
        self.assertEqual(gate.site("https://www.example.co.uk/a"), "example.co.uk")

    def test_quote_survives_inline_markup_and_punctuation(self):
        page = gate.page_text_from_html("<p>Acme <b>Compute</b> has been <a href='/x'>acquired</a>, by Globex Corporation.</p>")
        self.assertTrue(gate.quote_supported("Acme Compute has been acquired, by Globex Corporation.", page))

    def test_quote_found_in_script_data_and_metadata(self):
        script = '<script id="__NEXT_DATA__" type="application/json">{"body":"Acme Compute raised \\u002450M in a Series B led by Globex."}</script>'
        meta = '<meta property="og:description" content="Acme Compute is the GPU cloud for robotics teams.">'
        page = gate.page_text_from_html(f"<html><head>{meta}</head><body><div id=root></div>{script}</body></html>")
        self.assertTrue(gate.quote_supported("Acme Compute raised $50M in a Series B led by Globex", page))
        self.assertTrue(gate.quote_supported("Acme Compute is the GPU cloud for robotics teams", page))

    def test_elided_quote_needs_every_part_on_the_page(self):
        page = "Acme Compute has been acquired by Globex Corporation in an all-cash deal. The team stays in Austin."
        self.assertTrue(gate.quote_supported("Acme Compute has been acquired by Globex ... The team stays in Austin", page))
        self.assertFalse(gate.quote_supported("Acme Compute has been acquired by Globex ... The team moves to Dallas", page))

    def test_different_wording_is_not_a_match(self):
        self.assertFalse(gate.quote_supported("Acme Compute was bought by Globex Corporation", PAGE))

    def test_deal_on_the_targets_own_site_publishes(self):
        verdict = judge(deal_proposal(), map_key="ai")
        self.assertEqual(verdict.tier, gate.AUTO)
        deals = []
        gate.apply_op(verdict.op, entries=[], events=[], deals=deals)
        self.assertEqual([(d["target"], d["kind"], d["counterparty"], d["entity"], d["date"]) for d in deals],
                         [("Acme Compute", "acquisition", "Globex Corporation", "acme", "2026-11-20")])

    def test_deal_for_an_unlisted_target_needs_a_registry_or_wire_source(self):
        page = "Nimbus Labs has been acquired by Globex Corporation in an all-cash deal."
        unlisted = dict(entry_id="", source_quote="Nimbus Labs has been acquired by Globex Corporation", deal={"target": "Nimbus Labs"})
        self.assertEqual(judge(deal_proposal(source_url="https://nimbus.example/news", **copy.deepcopy(unlisted)), page=page).tier, gate.REVIEW)
        self.assertEqual(judge(deal_proposal(source_url="https://www.businesswire.com/news/nimbus", **copy.deepcopy(unlisted)), page=page).tier, gate.AUTO)

    def test_deal_already_tracked_is_skipped(self):
        tracked = [{"date": "2026-11-18", "kind": "acquisition", "target": "Acme Compute", "url": "https://globex.example/news"}]
        self.assertEqual(judge(deal_proposal(), deals=tracked).tier, gate.SKIP)
        self.assertEqual(judge(deal_proposal(deal={"kind": "raise"}), deals=tracked).tier, gate.AUTO)

    def test_old_or_malformed_deal_does_not_publish(self):
        self.assertEqual(judge(deal_proposal(deal={"date": "2026-08-01"})).tier, gate.REVIEW)
        self.assertEqual(judge(deal_proposal(deal={"kind": "merger"})).tier, gate.SKIP)
        self.assertEqual(judge(deal_proposal(deal={"date": "last week"})).tier, gate.SKIP)

    def test_clip_keeps_whole_sentences(self):
        text = "Runpod launched Hybrid Cloud. Teams can run workloads on GPUs they already own. When those are full, work falls back to Runpod."
        self.assertEqual(gate.clip(text, 90), "Runpod launched Hybrid Cloud. Teams can run workloads on GPUs they already own.")
        self.assertEqual(gate.clip("Short note.", 90), "Short note.")

    def test_clip_never_cuts_a_word_in_half(self):
        self.assertEqual(gate.clip("one two three four five six seven", 18), "one two three…")

    def test_clip_does_not_end_on_an_initial_or_abbreviation(self):
        text = "The servers are live. They run in US East N. Virginia and in the Oregon region for customers of Acme Inc. and its partners today."
        self.assertEqual(gate.clip(text, 45), "The servers are live.")
        self.assertEqual(gate.clip("Acme Inc. opened a site. It serves the whole region.", 34), "Acme Inc. opened a site.")

    def test_clip_does_not_end_inside_brackets(self):
        text = "The servers are live in two regions. More follow (see the list. It is long) over the coming year and beyond."
        self.assertEqual(gate.clip(text, 66), "The servers are live in two regions.")

    def test_clip_ends_a_long_sentence_at_a_semicolon(self):
        text = "Roche agreed to buy PathAI for USD 750 million upfront; no closing date beyond the second half of the year was given"
        self.assertEqual(gate.clip(text, 70), "Roche agreed to buy PathAI for USD 750 million upfront.")

    def test_quote_match_ignores_case_whitespace_and_curly_quotes(self):
        self.assertTrue(gate.quote_supported("the company’s  new   GPU cloud is live", "Today The Company's new GPU cloud is live."))


if __name__ == "__main__":
    unittest.main()
