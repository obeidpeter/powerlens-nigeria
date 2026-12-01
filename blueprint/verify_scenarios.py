"""Recompute the scenario CSV and test the headline audit arithmetic."""
import csv
from math import isclose
from pathlib import Path

ROOT = Path(__file__).resolve().parent
with (ROOT / "scenario_assumptions.csv").open(encoding="utf-8-sig") as f:
    inputs = {row["name"]: row for row in csv.DictReader(f)}
with (ROOT / "scenario_results.csv").open(encoding="utf-8-sig") as f:
    results = list(csv.DictReader(f))
assert len(inputs) == 6
assert len(results) == 18
assert {(r["name"], int(r["year"])) for r in results} == {
    (name, year) for name in inputs for year in (2030, 2035, 2040)
}
for row in results:
    x = inputs[row["name"]]
    n = int(row["year"]) - 2025
    g = float(x["growth"]) / 100
    loss = float(x["physicalLoss"]) / 100
    add = float(x["distributedGWPerYear"])
    cf = float(x["distributedCF"])
    grid = 39.20868 * (1 + g) ** n
    local = add * n * 8.76 * cf
    energy = grid * (1 - loss) + local * 0.9
    low = 39.20868 * (1 + max(0, g - 0.02)) ** n * (1 - min(0.25, loss + 0.03)) + local * 0.75 * 0.85
    high = 39.20868 * (1 + g + 0.02) ** n * (1 - max(0.04, loss - 0.03)) + local * 1.25 * 0.95
    expected = {
        "netTWh":energy, "lowTWh":low, "highTWh":high, "grossGridTWh":grid,
        "newDistributedGrossTWh":local, "illustrativeNewDistributedCapexLowUSDbn":add*n*0.9,
        "illustrativeNewDistributedCapexHighUSDbn":add*n*2.0
    }
    for k, value in expected.items():
        assert isclose(float(row[k]), value, abs_tol=0.00501), (row["name"], row["year"], k)
    assert low <= energy <= high
assert 12912114 - 8352714 == 4559400
assert isclose((358.32 + 321.26) * 2, 1359.16)
assert 50 * 63 + 100 * 200 == 23150
assert 5000000 * 50 * (200 - 63) * 12 == 411000000000
print("Verified 18 scenario rows across six pathways and four audit identities.")
