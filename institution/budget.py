"""Rebuild nominal NGN budget outputs from editable CSV inputs. No external packages."""
from pathlib import Path
from decimal import Decimal as D, ROUND_HALF_UP
import csv
P = Path(__file__).parent
CASES = ('Low', 'Medium', 'Ambitious')
YEARS = (2027, 2028, 2029)
def read(name):
    with (P / name).open(encoding='utf-8') as handle:
        return list(csv.DictReader(handle))
def write(name, rows):
    with (P / name).open('w', newline='', encoding='utf-8') as handle:
        writer = csv.DictWriter(handle, fieldnames=list(rows[0]))
        writer.writeheader()
        writer.writerows(rows)
def money(number):
    return int(D(number).quantize(D(1), rounding=ROUND_HALF_UP))
def run():
    rows = read('budget-inputs.csv')
    options = {x['scenario']:x for x in read('budget-controls.csv')}
    if set(options) != set(CASES): raise ValueError('Supply controls for the three named cases.')
    if len({(x['scenario'],x['driver']) for x in rows}) != len(rows): raise ValueError('Duplicate budget driver.')
    detail, summary = [], []
    for scenario in CASES:
        case = options[scenario]
        costs, rates = D(case['annual_cost_escalation']), D(case['annual_price_escalation'])
        cumulative, peak_deficit = 0, 0
        for i, year in enumerate(YEARS):
            totals = {'cost':0, 'income':0, 'oneoff':0, 'sponsorship':0, 'grant':0}
            for r in (item for item in rows if item['scenario'] == scenario):
                kind = r['kind']
                if kind not in ('cost', 'income'): raise ValueError(f'Unknown kind: {kind}')
                q = D(r[f'qty_{year}'])
                unit = D(r['unit_rate_ngn_2027']) * (1 + (costs if kind=='cost' else rates))**i
                if q < 0 or unit < 0: raise ValueError('Use nonnegative quantities and prices.')
                amount = money(q*unit)
                totals[kind] += amount
                if r['group'] in ('oneoff','sponsorship','grant'): totals[r['group']] += amount
                detail.append(dict(scenario=scenario, year=year, kind=kind, group=r['group'], driver=r['driver'], quantity=str(q), unit=r['unit'], unit_rate_ngn=money(unit), total_ngn=amount))
            contingency = money(D(totals['cost'])*D(case['contingency']))
            outflow = totals['cost']+contingency
            net = totals['income']-outflow
            cumulative += net
            peak_deficit=max(peak_deficit,-cumulative)
            routine_month=money(D(outflow-totals['oneoff']*(1+D(case['contingency'])))/12)
            summary.append(dict(scenario=scenario,year=year,direct_spend_ngn=totals['cost'],contingency_ngn=contingency,planned_outflow_ngn=outflow,uncommitted_revenue_ngn=totals['income'],annual_cash_balance_ngn=net,cumulative_balance_from_zero_ngn=cumulative,peak_year_end_financing_need_ngn=peak_deficit,routine_monthly_cost_ngn=routine_month,three_month_reserve_target_ngn=3*routine_month,cash_balance_if_no_sponsors_or_grants_ngn=net-totals['sponsorship']-totals['grant']))
    write('budget-detail.csv', detail); write('budget-summary.csv', summary)
if __name__=='__main__': run()
