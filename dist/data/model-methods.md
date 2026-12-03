# PowerLens Nigeria · Model handbook

Revision 1.2 · Editorial date 3 December 2026.

## How to use the seven models

Choose a model on the simulators page. Replace the starting assumptions with measured consumption, dated prices, a project quote, a budget or a documented policy assumption. Read the result beside its starting example. Download a scenario to preserve the exact inputs and formulas. A copied scenario URL includes the input values explicitly.

All starting prices, equipment capacities, discounts, fuel-use rates, project costs and operating assumptions are illustrative. They do not represent observed Nigerian tariffs or market averages. Values in this handbook are reproduced from the versioned calculation engine. Fixed-price cash flows assume no inflation. Money, capacity, annual energy and measurement intervals are kept distinct.

## Scope and verification

These models estimate bills, annual energy balance or financial consequences for specified assumptions. Network stability, infrastructure siting, appliance safety, affordability for real households, actual market remittance and engineering-grade adequacy need separate evidence. Missing payback or cost-recovery denominators display an explanation. Values are computed in-browser and downloaded on request. No user inputs leave the browser during calculation.



## Electricity tariff

Who pays for a discounted unit of electricity?

Try a protected first block of units and a levy on heavier use. Follow the bill, the public contribution and the cash actually received.

### Inputs and starting example

| Input | Unit | Starting value | Supported range |
|---|---|---:|---|
| Monthly consumption | kWh | 180 | 0–10000000 |
| Cost-recovery price | ₦/kWh | 180 | 0–100000 |
| Standard retail tariff | ₦/kWh | 120 | 0–100000 |
| Protected first block | kWh | 50 | 0–10000000 |
| Protected-block tariff | ₦/kWh | 60 | 0–100000 |
| Levy on units above the block | ₦/kWh | 0 | 0–100000 |
| Public contribution paid | % | 75 | 0–100 |
| Customer bill collected | % | 100 | 0–100 |



### Equations

- Protected units = min(consumption, block). Remaining units = consumption − protected units.

- Customer bill = protected units × protected tariff + remaining units × (retail tariff + levy).

- Public contribution due = max(energy cost − bill, 0). Cash received = bill × collection share + contribution due × public payment share.



### Default results

| Measure | Value | Unit |
|---|---:|---|
| Monthly customer bill | 18,600 | ₦ |
| Public contribution due | 13,800 | ₦ |
| Cash received by the sector | 28,950 | ₦ |
| Public contribution received | 10,350 | ₦ |
| Cash gap after both payments | 3,450 | ₦ |
| Cash above modelled cost | 0 | ₦ |
| Levy included in bill | 0 | ₦ |



### Interpretation

One illustrative account for one month. Cost recovery and any levy are pooled within this account. A real lifeline scheme would pool across customers and depend on eligibility, household size, service quality and a funding rule. VAT, fixed charges, arrears and vending deductions are excluded. Use the tariff on your own bill.



### Background evidence

- [NERC tariff guidance](https://nerc.gov.ng/faq/electricity-tariffs/)



## Generation mix

How much energy can a mix of plants produce in one year?

Compare gas, hydro and solar using annual energy. Change the plant mix, output assumption, mechanical availability and network losses.

### Inputs and starting example

| Input | Unit | Starting value | Supported range |
|---|---|---:|---|
| Gas nameplate capacity | MW | 500 | 0–1000000 |
| Gas target annual capacity factor | % | 60 | 0–100 |
| Gas physical availability | % | 80 | 0–100 |
| Hydro nameplate capacity | MW | 200 | 0–1000000 |
| Hydro target annual capacity factor | % | 47 | 0–100 |
| Hydro physical availability | % | 90 | 0–100 |
| Solar nameplate capacity | MW | 100 | 0–1000000 |
| Solar target annual capacity factor | % | 20 | 0–100 |
| Solar physical availability | % | 98 | 0–100 |
| Network energy loss | % | 10 | 0–100 |



### Equations

- For each technology, realised capacity factor = min(target annual capacity factor, physical availability). Gross annual energy (GWh) = MW × 8,760 × realised factor / 1,000.

- Delivered energy = sum of gross energy × (1 − network loss). Average gross MW = gross GWh / 8.76.



### Default results

| Measure | Value | Unit |
|---|---:|---|
| Annual gross generation | 3,626.64 | GWh |
| Annual delivered energy | 3,263.976 | GWh |
| Average gross output | 414 | MW |
| Gas output | 2,628 | GWh |
| Hydro output | 823.44 | GWh |
| Solar output | 175.2 | GWh |



### Interpretation

A non-leap year and flat annual averages. The target capacity factor already includes utilisation, fuel and weather. Availability caps that factor, so ordinary outages are not counted twice. Annual energy cannot establish evening adequacy, ramping capability, local reliability or transmission constraints.



### Background evidence

- [EIA capacity factor definition](https://www.eia.gov/tools/glossary/index.php?id=Capacity_Factor)

- [NERC generation reporting](https://nerc.gov.ng/resources/nerc-q2-2026-report-highlights/)



## National reform

Can more generation, better billing and subsidy payments close the cash gap?

Test a simplified annual electricity market. Fuel availability limits thermal output. Network capacity caps delivery. Meter coverage and collections affect how much cash returns.

### Inputs and starting example

| Input | Unit | Starting value | Supported range |
|---|---|---:|---|
| Gas capacity available before fuel restriction | MW | 4600 | 0–1000000 |
| Gas-supported operating share | % | 70 | 0–100 |
| Other average generation | MW | 900 | 0–1000000 |
| Additional renewable nameplate | MW | 500 | 0–1000000 |
| Additional renewable capacity factor | % | 20 | 0–100 |
| Existing average delivery ceiling | MW | 4100 | 0–1000000 |
| Network investment | ₦ bn | 60 | 0–1000000 |
| Assumed deliverable gain per ₦bn | MW/₦bn | 1 | 0–1000 |
| Physical distribution losses | % | 10 | 0–100 |
| Share of energy on metered accounts | % | 60 | 0–100 |
| Unmetered energy value captured in bills | % | 65 | 0–100 |
| Collection on customer bills | % | 80 | 0–100 |
| Retail tariff | ₦/kWh | 120 | 0–100000 |
| Service cost per delivered unit | ₦/kWh | 180 | 0–100000 |
| Subsidy obligation actually paid | % | 70 | 0–100 |
| Opening validated arrears | ₦ bn | 600 | 0–1000000 |
| Arrears appropriation outside current bills | ₦ bn | 90 | 0–1000000 |



### Equations

- Average available MW = gas MW × fuel share + other average MW + renewable MW × capacity factor. Throughput = min(available MW, existing delivery ceiling + grid investment × assumed gain).

- Delivered TWh = throughput × 8,760 / 1,000,000 × (1 − physical loss). Billed TWh = delivered TWh × [metered energy share + (1 − metered share) × unmetered billing yield].

- Bills (₦bn) = billed TWh × tariff. Public obligation = delivered TWh × max(cost − tariff, 0). Current cash gap = max(0, delivered cost − customer receipts − public receipts).

- Closing modelled arrears = max(opening validated arrears − separately funded repayment, 0) + current cash gap.



### Default results

| Measure | Value | Unit |
|---|---:|---|
| Delivered energy | 32.797 | TWh/year |
| Current cash gap | 1,818.29 | ₦ bn |
| Closing modelled arrears | 2,328.29 | ₦ bn |
| Energy billed | 28.206 | TWh/year |
| Customer receipts | 2,707.757 | ₦ bn |
| Public contribution due | 1,967.846 | ₦ bn |
| Public contribution received | 1,377.492 | ₦ bn |
| Average available output above ceiling | 60 | MW |
| Separate network capital budget | 60 | ₦ bn |



### Interpretation

A one-year accounting experiment. Metering is expressed as a share of energy and assumes perfect billing of metered volume. It does not mean every new meter will raise collections. The investment-to-MW gain is a user hypothesis. Capital funding is ring-fenced and shown separately. Historical debt interest, contracts, fixed costs, outages, weather covariance and investment lead times are excluded.



### Background evidence

- [NERC quarterly operating and commercial measures](https://nerc.gov.ng/resources/nerc-q2-2026-report-highlights/)

- [NERC billing and collection definitions](https://nerc.gov.ng/wp-content/uploads/2026/01/2025_Q3-Report.pdf)



## Household power costs

What would the same electricity use cost from five different sources?

Compare grid, petrol, diesel, solar with storage, and a grid–solar hybrid. Every option supplies the same annual demand under your assumptions.

### Inputs and starting example

| Input | Unit | Starting value | Supported range |
|---|---|---:|---|
| Monthly household use | kWh | 180 | 1–10000000 |
| Grid tariff | ₦/kWh | 120 | 0–100000 |
| Petrol price | ₦/litre | 1000 | 0–100000 |
| Petrol consumption | litres/kWh | 0.45 | 0–10 |
| Petrol generator purchase | ₦ | 250000 | 0–1000000000000 |
| Petrol generator annual maintenance | ₦ | 35000 | 0–1000000000000 |
| Diesel price | ₦/litre | 1350 | 0–100000 |
| Diesel consumption | litres/kWh | 0.33 | 0–10 |
| Diesel generator purchase | ₦ | 600000 | 0–1000000000000 |
| Diesel generator annual maintenance | ₦ | 50000 | 0–1000000000000 |
| Generator cost-recovery life | years | 6 | 1–60 (whole years) |
| Solar and initial battery installed cost | ₦ | 3000000 | 0–1000000000000 |
| Monthly use the solar installation is sized for | kWh | 180 | 1–10000000 |
| Solar annual maintenance | ₦ | 35000 | 0–1000000000000 |
| Battery replacement | ₦ | 650000 | 0–1000000000000 |
| Battery replacement interval | years | 7 | 1–60 (whole years) |
| Solar project life | years | 20 | 1–60 (whole years) |
| Annual financing / discount rate | % | 12 | 0–100 |
| Hybrid energy supplied by solar | % | 55 | 0–100 |



### Equations

- Annual kWh = monthly kWh × 12. Grid cost = annual kWh × tariff. Fuel cost = annual kWh × litres/kWh × fuel price.

- Annual generator cost = fuel + maintenance + purchase × capital recovery factor (CRF). CRF = r / [1 − (1 + r)^−years], or 1 / years when r = 0.

- Solar annual cost = [(initial cost + discounted future battery replacements) × CRF + maintenance] × (monthly use ÷ monthly use the installation is sized for). Replace only before project end.

- Hybrid cost = solar share × full solar annual cost + grid share × grid annual cost. This estimates a proportionally resized solar installation.



### Default results

| Measure | Value | Unit |
|---|---:|---|
| Grid only | 259,200 | ₦/year |
| Petrol generator | 1,067,806.43 | ₦/year |
| Diesel generator | 1,158,215.431 | ₦/year |
| Solar with battery | 493,806.578 | ₦/year |
| Grid–solar hybrid | 388,233.618 | ₦/year |
| Annual comparable consumption | 2,160 | kWh/year |



### Interpretation

This is an annual cost comparison assuming every scenario meets demand. The solar cost, battery replacement and solar maintenance entered describe an installation sized for a stated monthly use. They are scaled in proportion to the monthly use being compared. Quotes include fixed costs, so enter a quote sized for your own use where you have one. Generator purchase and maintenance stay as entered. Solar adequacy, generator sizing, fuel use at partial load, grid availability and financing fees need separate checks. Solar and hybrid equipment costs rarely scale exactly in proportion to energy. All unit prices are illustrative inputs. Inflation, taxes, export income, salvage and extraordinary repairs are excluded.



### Background evidence

- [EIA electricity measurement](https://www.eia.gov/energyexplained/electricity/measuring-electricity.php)

- [DOE solar system components](https://www.energy.gov/cmei/systems/solar-photovoltaic-system-design-basics)



## SME outage costs

How much is interrupted trading costing a business?

Compare today’s backup with a proposed improvement. Count the contribution lost when work stops, then compare it with the cost of restoring those hours.

### Business calculator guided entry

Enter opening hours and hours without grid supply on a typical trading day. Enter one month of variable backup fuel or electricity spending and low/high contribution lost per unserved hour. Contribution is lost sales less costs avoided. Monthly receipt spending divided by estimated backup kWh gives the existing variable backup price. Estimated backup kWh = monthly trading days × daily outage hours × existing backup coverage fraction × average operating load. Enter maintenance and fixed overhead separately in advanced assumptions. The guide displays annual running cash expense, trading contribution recovered, the annual equivalent of the upfront upgrade, and net economic gain or loss at the low and high contribution estimates. The detailed comparison uses the high estimate. The break-even result compares the change in total annual cost with the trading hours recovered. The one-page summary includes the assumptions, result range and a link to reopen the scenario. Readers can print or save a PDF, copy the text or open it in WhatsApp. Shared links and JSON downloads preserve the sensitivity range.

### Inputs and starting example

| Input | Unit | Starting value | Supported range |
|---|---|---:|---|
| Trading days per month | days | 24 | 1–31 |
| Opening hours per day | hours | 9 | 0.1–24 |
| Average operating load | kW | 4 | 0–1000000 |
| Share of opening time without grid | % | 45 | 0–100 |
| Outage hours covered by existing backup | % | 35 | 0–100 |
| Outage hours covered after upgrade | % | 85 | 0–100 |
| Grid tariff | ₦/kWh | 120 | 0–100000 |
| Existing backup variable cost | ₦/kWh | 510 | 0–100000 |
| Upgrade backup variable cost (all covered hours) | ₦/kWh | 200 | 0–100000 |
| Contribution lost per unserved hour | ₦/hour | 4500 | 0–10000000000 |
| Existing annual backup overhead | ₦ | 90000 | 0–1000000000000 |
| Post-upgrade annual backup overhead | ₦ | 150000 | 0–1000000000000 |
| Additional equipment investment | ₦ | 1800000 | 0–1000000000000 |
| Upgrade project life | years | 7 | 1–60 (whole years) |
| Annual financing / discount rate | % | 12 | 0–100 |



### Equations

- Annual outage hours = trading days × 12 × opening hours × outage share. Unserved hours = outage hours × (1 − backup coverage).

- Annual economic cost = grid energy cost + backup energy cost + fixed overhead + unserved hours × lost contribution. Upgrade economic cost also includes additional equipment × CRF.

- Annual economic saving = current economic cost − upgrade economic cost. Simple payback = additional investment / annual operating and trading benefit before financing, when positive.

- Break-even trading contribution per recovered hour = (change in annual running cash expense + annualised equipment cost) / reduction in unserved trading hours. If the upgrade loses hours, an annual cost saving sets a maximum contribution per lost hour. With equal hours, compare annual costs directly.



### Default results

| Measure | Value | Unit |
|---|---:|---|
| Current annual economic cost | 5,018,817.6 | ₦/year |
| Upgrade annual economic cost | 2,809,171.925 | ₦/year |
| Annual economic saving | 2,209,645.675 | ₦/year |
| Current unserved trading time | 758.16 | hours/year |
| Upgrade unserved trading time | 174.96 | hours/year |
| Current energy and backup cash expense | 1,607,097.6 | ₦/year |
| Upgrade energy and backup cash expense | 1,627,440 | ₦/year |
| Simple payback | 0.691 | years |
| Change in running cash expense | 20,342.4 | ₦/year |
| Trading contribution recovered | 2,624,400 | ₦/year |
| Annualised upgrade equipment cost | 394,411.925 | ₦/year |



### Interpretation

Lost contribution means sales lost less costs avoided. Enter only losses actually attributable to outages after allowing for rescheduled work. Refrigeration spoilage, contract penalties and staff overtime need separate checks. Treat the post-upgrade cost as a measured blend of all backup sources.



### Background evidence

- [EIA energy and power units](https://www.eia.gov/energyexplained/electricity/measuring-electricity.php)



## Solar investment

What would solar have to displace to pay for itself?

Size a first-pass solar and battery system around an energy target. Change the replaced power price and test the effect on savings and payback.

### Inputs and starting example

| Input | Unit | Starting value | Supported range |
|---|---|---:|---|
| Target electricity displaced per day | kWh/day | 6 | 0.01–10000000 |
| Equivalent peak sun hours | hours/day | 4.5 | 0.1–12 |
| PV performance ratio after conversion losses | % | 78 | 1–100 |
| Share of usable PV output matched to load | % | 80 | 1–100 |
| Share of displaced load served through battery | % | 45 | 0–100 |
| Usable battery depth of discharge | % | 80 | 1–100 |
| Battery-to-load discharge efficiency | % | 90 | 1–100 |
| Battery charging efficiency | % | 95 | 1–100 |
| Fully installed PV cost excluding battery | ₦/kWp | 1250000 | 0–1000000000 |
| Installed battery cost per nameplate kWh | ₦/kWh | 220000 | 0–1000000000 |
| Marginal cost of displaced power | ₦/kWh | 320 | 0–100000 |
| Annual operating cost | ₦ | 32000 | 0–1000000000000 |
| Battery life | years | 7 | 1–60 (whole years) |
| Project life | years | 20 | 1–60 (whole years) |
| Annual discount rate | % | 12 | 0–100 |



### Equations

- Battery-delivered demand = daily target × night share. Battery nameplate kWh = battery-delivered demand / (usable depth × discharge efficiency).

- PV energy needed = direct demand + battery-delivered demand / (charge efficiency × discharge efficiency). PV kWp = PV energy needed / (sun hours × performance ratio × matched share).

- Installed cost = PV kWp × installed PV price + battery kWh × installed battery price. Gross saving = daily displaced kWh × 365 × marginal avoided price.

- Net annual cash saving = gross saving − annual operating cost. Simple payback = upfront cost / positive net annual cash saving. Discounted NPV = annual saving / CRF − initial cost − present value of battery replacements.



### Default results

| Measure | Value | Unit |
|---|---:|---|
| Estimated PV capacity | 2.3 | kWp |
| Battery nameplate capacity | 3.75 | kWh |
| Estimated installed cost | 3,699,775.079 | ₦ |
| Displaced electricity | 2,190 | kWh/year |
| Net annual cash saving | 668,800 | ₦/year |
| Simple payback | 5.532 | years |
| Net present value | 753,789.369 | ₦ |



### Interpretation

One representative day repeated for 365 days. Enter measured demand and site-specific solar yield. The performance ratio is upstream of battery losses and the matching share addresses timing or curtailment. Seasonal yield, peak inverter power, cloudy-day autonomy, degradation, taxes, export sales and roof surveys require separate analysis. Simple payback excludes battery replacements. NPV includes them. The starting PV price of ₦1,250,000/kWp is about US$900/kW at ₦1,392/US$. That is the low end of the US$900–2,000/kW installation range assumed in the PowerLens electricity futures report. IRENA’s 2024 global average for utility-scale projects was US$691/kW, and small installations usually cost more per kW. The starting battery price and price of displaced power are illustrative. Replace all three with dated quotes and your own bills.



### Background evidence

- [DOE solar photovoltaic system design](https://www.energy.gov/cmei/systems/solar-photovoltaic-system-design-basics)

- [DOE electricity storage basics](https://www.energy.gov/cmei/systems/solar-integration-solar-energy-and-storage-basics)

- [IRENA renewable power generation costs in 2024](https://www.irena.org/-/media/Files/IRENA/Agency/Publication/2025/Jul/IRENA_TEC_RPGC_in_2024_Summary_2025.pdf)



## State electricity planning

Can a proposed state scheme meet demand at an affordable tariff?

Name the jurisdiction, enter the scheme’s customers and resource assumptions, and compare energy served, revenue needs and budget support.

### Inputs and starting example

| Input | Unit | Starting value | Supported range |
|---|---|---:|---|
| Planning jurisdiction | Jurisdiction | FCT | 36 states and FCT |
| Connected households | households | 25000 | 0–100000000 |
| Average household demand | kWh/day | 3 | 0–1000 |
| Annual business and public demand | GWh | 30 | 0–1000000 |
| Proposed generation nameplate | MW | 20 | 0–1000000 |
| Annual generation capacity factor | % | 42 | 0–100 |
| Network annual transfer ceiling | GWh | 80 | 0–1000000 |
| Delivery losses | % | 12 | 0–100 |
| Generation and network capital cost | ₦ bn | 18 | 0–10000000 |
| Non-repayable capital contribution | % | 35 | 0–100 |
| Investment recovery period | years | 15 | 1–60 (whole years) |
| Annual financing rate | % | 10 | 0–100 |
| Annual fixed operating cost | ₦ bn | 0.65 | 0–100000 |
| Variable cost per gross kWh used | ₦/kWh | 30 | 0–100000 |
| Affordable retail tariff assumption | ₦/kWh | 110 | 0–100000 |
| Customer collection rate | % | 85 | 0–100 |



### Equations

- Demand GWh = households × daily kWh × 365 / 1,000,000 + non-household GWh. Gross generation GWh = MW × 8.76 × capacity factor.

- Delivered GWh = min(demand, min(generation, network ceiling) × (1 − losses)). Variable cost is charged on the gross energy used for that delivery.

- Annual revenue requirement = capital net of grant × CRF + fixed operating cost + variable cost. Required retail rate = annual requirement / (delivered kWh × collection share).

- Required annual support = max(0, annual requirement − projected collections).



### Default results

| Measure | Value | Unit |
|---|---:|---|
| Energy delivered | 57.375 | GWh/year |
| Annual demand unserved | 0 | GWh/year |
| Annual support required | 0 | ₦ bn |
| Annual revenue requirement | 4.144 | ₦ bn |
| Retail rate to recover cost | 84.977 | ₦/kWh |
| Grant required at inception | 6.3 | ₦ bn |
| Projected customer receipts | 5.365 | ₦ bn |



### Interpretation

State selection labels the scenario. Every state starts with the same editable example. Annual energy balance cannot establish village-level access, peak adequacy, customer affordability or the jurisdiction’s legal authority over an individual project. Spinning reserve, grid interconnection, land, environmental approvals and procurement need project-specific studies.



### Background evidence

- [EIA capacity and energy units](https://www.eia.gov/energyexplained/electricity/measuring-electricity.php)


