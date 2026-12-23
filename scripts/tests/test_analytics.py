from pathlib import Path
import unittest

ROOT = Path(__file__).resolve().parents[2]


class AnalyticsTest(unittest.TestCase):
    def test_one_production_tag_in_head(self):
        layout = (ROOT / "_layouts/default.html").read_text()
        include = "{% include analytics.html %}"
        self.assertEqual(layout.count(include), 1)
        self.assertIn(include, layout.split("<head>")[1].split("</head>")[0])
        source = (ROOT / "_includes/analytics.html").read_text()
        self.assertIn("jekyll.environment == 'production'", source)
        self.assertEqual(source.count("gtag('config'"), 1)
