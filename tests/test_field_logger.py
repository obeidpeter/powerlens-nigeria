from decimal import Decimal
from pathlib import Path
import sys
import unittest
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/"editorial/fieldwork"))
from logger_summary import summaries


class LoggerTest(unittest.TestCase):
    def row(self,**values):
        base=dict(site_code="S01",local_date="2026-12-03",supply_source="isolated_minigrid",
                  interval_start="2026-12-03T22:00:00+01:00",interval_end="2026-12-04T00:00:00+01:00",
                  observed_minutes="90",energised_minutes="45",evidence_id="S01-raw",measurement_method="Grid-side logger")
        return base | values

    def test_known_measurements_are_reported_with_actual_coverage(self):
        a=self.row(interval_start="2026-12-03T21:00:00+01:00",interval_end="2026-12-03T22:00:00+01:00",observed_minutes="60",energised_minutes="30")
        b=self.row()
        r,=summaries([b,a])
        self.assertEqual((r['observed_hours'],r['energised_hours'],r['uncovered_hours']),
                         (Decimal('2.5'),Decimal('1.25'),Decimal('21.5')))

    def test_no_observation_differs_from_observed_zero(self):
        self.assertEqual(summaries([]),[])
        self.assertEqual(summaries([self.row(energised_minutes="0")])[0]['energised_hours'],0)
        with self.assertRaises(ValueError): summaries([self.row(observed_minutes="0",energised_minutes="0")])

    def test_unattributed_power_is_kept_apart_from_grid_power(self):
        a,b=summaries([self.row(),self.row(supply_source="mixed_or_unknown")])
        self.assertNotEqual(a['supply_source'],b['supply_source'])

    def test_invalid_observations_are_rejected(self):
        for values in [dict(energised_minutes="91"),dict(observed_minutes="121"),
                       dict(interval_start="2026-12-03T22:00:00"),dict(interval_end="2026-12-04T00:01:00+01:00"),
                       dict(supply_source="unclear"),dict(evidence_id=""),dict(observed_minutes="NaN")]:
            with self.subTest(values=values), self.assertRaises(ValueError): summaries([self.row(**values)])
        with self.assertRaises(ValueError): summaries([self.row(),self.row()])


if __name__ == '__main__':
    unittest.main()
