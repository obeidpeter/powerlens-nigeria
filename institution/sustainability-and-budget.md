# Three-year operating budget

Proposed nominal naira cash budget, 2027–2029 • Prepared 1 December 2026. All figures below are planning estimates, before entity-specific tax and financing. No founder funding, grant award or sponsor contract is confirmed. Rates are commissioning allowances, not quotes. Amounts in this table are ₦ millions, rounded from the machine-readable model.

| Operating case | 2027 spend / income | 2028 spend / income | 2029 spend / income | Cumulative gap at year three |
|---|---:|---:|---:|---:|
| Low | 17.92 / 2.82 | 19.09 / 9.76 | 23.99 / 14.24 | 34.18 |
| Medium | 47.85 / 19.96 | 49.90 / 43.11 | 68.20 / 59.93 | 42.95 |
| Ambitious | 132.15 / 67.00 | 152.63 / 127.44 | 199.94 / 197.94 | 92.35 |

## What operating at the minimum involves

In the low case, budget ₦17.92m for the first year, of which ₦2.67m includes the initial build and equipment with their contingency. Routine spending averages ₦1.27m a month. Three months of operating reserve based on that run rate is ₦3.81m. Opening cash to pay for setup and that reserve together is approximately ₦6.48m, before first receipts. This is a short runway plan. Funding twelve months at the modelled sales level still requires ₦15.10m of subsidy or underwriting beyond the included income. If every revenue assumption fails, the full year costs ₦17.92m. If staff, hardware or engineering are genuinely provided in kind, record their economic value and remove only the corresponding cash line.

Medium funds a full twenty-episode first season, two research/data positions measured in person-months and more independent technical maintenance. Ambitious funds reporting, documentaries and wider geographic coverage. Bigger revenues assume more packages sold, commissioned services and eligible grant disbursements. The ambitious case still loses ₦2.00m in year three and has a large accumulated funding need. A budget case should be selected based on secured funds and staff access.

## Cost and income assumptions

The editable inputs contain quantity, rate, unit and rationale for 17 drivers in each case. The cost categories cover start-up, editorial control, researchers, field commissioners, engineers, production and accessible transcripts, hosting, tools, governance and reader outreach. They assume no newly rented office and allocate some relationship development to a part-time role. Include rent, travel security, actual legal fees and employer obligations when contracts and operating sites are confirmed. Any overhead donated by a related company should be disclosed.

The controls assume 10% annual unit-cost escalation, 8% annual revenue-price escalation and an 8% reserve for unplanned costs. These inputs are sensitivities rather than forecasts of Nigerian inflation, FX or advertising prices. For year t, the driver cash amount is quantity × initial rate × (1 + relevant escalation rate) raised to the number of years since 2027. The model rounds each cash driver to the nearest naira. Total spend adds the expense contingency. Annual balance equals potential receipts less spend. Cumulative balance starts at zero. The year-end funding gap can understate the amount needed during the year if bills fall due before grant or sponsor receipts.

The three-month reserve in the summary is a target for liquidity, calculated from routine spend, not another cost already spent. The sensitivity removes all underwriting and grant receipts and keeps advertising, workshops and commissions at their assumed levels. In the low first year that produces a ₦16.30m gap. A delayed grant also creates a financing need even if earned. Track each restricted grant against eligible costs and timing. Cash blocked by a grant restriction cannot pay unrestricted salaries.

## Using the model

Edit **budget-inputs.csv** for monthly staff time, daily rates, item quantities, expected paid contracts and sponsor cash receipts. Edit **budget-controls.csv** for escalation and contingency. From the institution directory run:

```sh
python3 budget.py
```

**budget-detail.csv** lists the calculated naira amount for each driver, case and year. **budget-summary.csv** provides spend, income, annual balance, cumulative gap, reserve targets and the sponsor/grant downside. Replace assumptions with quotes or evidence before a commitment. Treat funding pledges as separate from deposits in the bank.

## How the funding gap could close

Take the low case first. Secure a founder or mission-aligned underwriting commitment for the first operating quarter and the cost of startup. Demonstrate three repeatable outputs comprising a monthly data edition, a consumer workshop and a professional methods briefing. A series sponsor can support distribution or accessibility with an air-time credit, leaving conclusions to the editor. A university or trade association can commission training with a fixed fee and named outcomes. Recurring institutional contracts become forecast inputs only after a written agreement and payment terms. Reinvest surpluses in the free public products.

Each month the publisher should reconcile bank receipts, outstanding invoices, restricted funds and budget deviations. Reforecast the next thirteen weeks with actual invoice and payroll dates. Before expanding to the medium case, check that core payroll and data verification have cash cover and that the buyer of a sponsored series has accepted editorial independence. If income falls short, slow expensive travel and documentary commissioning first while preserving source review, corrections and maintenance.

The proposed mix follows evidence that Nigerian independent publishers use multiple routes to sustainability. No example publisher’s rates, audience or grants have been used as guaranteed PowerLens income. [Premium Times memberships](https://members.premiumtimesng.com/subscriptions) · [MDIF Nigeria Media Innovation Program](https://namip.mdif.org/) · [Nigerian digital news membership study](https://doi.org/10.1080/23743670.2026.2698687)
