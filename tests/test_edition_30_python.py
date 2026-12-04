"""Verification tests for Edition 30 improvements: state solar yields, compacted money-flow, LF CSVs & developer docs."""
import importlib.util
import json
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DIST = ROOT / "dist"


def load_module(name, rel_path):
    spec = importlib.util.spec_from_file_location(name, ROOT / rel_path)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


class Edition30PythonTests(unittest.TestCase):
    def test_state_solar_yield_matches_atlas_for_all_37_states(self):
        solar_mod = load_module("build_state_solar_yield", "scripts/build-state-solar-yield.py")
        payload = solar_mod.build()
        atlas = json.loads((DIST / "data/atlas-states.json").read_text(encoding="utf-8"))
        self.assertEqual(len(payload["states"]), 37)
        for state in atlas["states"]:
            self.assertIn(state["id"], payload["states"])
            self.assertEqual(payload["states"][state["id"]]["pvoutYear"], int(state["pvout_year"]))
        self.assertTrue((DIST / "data/state-solar-yield.mjs").is_file())

    def test_compacted_money_flow_json_uses_deduplicated_lookup_tables(self):
        raw = (DIST / "data/money-flow.json").read_text(encoding="utf-8")
        self.assertLess(len(raw.encode("utf-8")), 130000)
        parsed = json.loads(raw)
        self.assertEqual(len(parsed["quarterSources"]), 6)
        self.assertIn("printed", parsed["basisTable"])
        self.assertGreaterEqual(len(parsed["citationTable"]), 30)
        self.assertEqual(len(parsed["records"]), 72)

    def test_generated_csvs_use_lf_line_endings_without_crlf(self):
        for rel in (
            "data/grid-disturbances.csv",
            "data/right-of-reply.csv",
            "data/state-tariffs.csv",
            "data/state-markets.csv",
            "data/money-flow.csv",
        ):
            raw = (DIST / rel).read_bytes()
            self.assertNotIn(b"\r\n", raw, f"{rel} should use LF line endings")

    def test_follow_page_documents_openapi_curl_and_mcp_snippets(self):
        html = (DIST / "follow.html").read_text(encoding="utf-8")
        self.assertIn("/api/v1/openapi.json", html)
        self.assertIn("curl -s", html)
        self.assertIn("mcpServers", html)


if __name__ == "__main__":
    unittest.main()
