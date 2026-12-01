# Electricity futures for 2030, 2035 and 2040

**Review date** 1 December 2026. **Edition** 1.0. **Scope** the attached 22 November 2026 proposal, NERC-regulated grid statistics, comparable policy options and illustrative planning assumptions. Source IDs in the accompanying CSVs resolve to the original links in the source register. Each source retains its own reporting period.

## What the numbers measure

Begin with the NERC full-year, grid-connected generation observation of **39.20868 TWh in 2025**. Starting with 2025 avoids converting an unusually good or bad month into an entire year. October 2026 averaged 4,047 MW, below the 2025 average of about 4,476 MW. Positive growth assumptions therefore require recovery. [AR](https://nerc.gov.ng/resources/2025-annual-report-accounts/) [G](https://nerc.gov.ng/media/nerc-publishes-october-operational-performance-factsheet/)

The model measures annual energy reaching a defined boundary from the national grid and incremental independent distributed assets built after 2025. It excludes pre-existing off-grid generation, captive output, exports/imports as separate flows, and losses after the defined delivery boundary. National grid output includes any grid-connected renewable projects. Independent solar added here must be outside the central generation series. This makes the paths reproducible without inventing a nationwide off-grid baseline.

**Grid output (TWh)** = 39.20868 × (1 + g)^(year − 2025). **Modeled grid delivery** = grid output × (1 − physical loss assumption). **Additional distributed generation (TWh)** = annual new GW × years elapsed × 8.76 × assumed effective capacity factor. **Additional distributed delivery** = that quantity × 90%. The result sums modeled grid and incremental distributed delivery. The 8.76 factor assumes 8,760 hours/year and converts GW to TWh. The scenario comparison uses full-year-equivalent commissioned capacity at each horizon. Real assets enter service throughout the year.

Physical loss is a scenario input. ATC&C contains billing and collection failures and is unsuitable as a physical delivery loss. The fixed distributed 90% delivery factor is independent of bill collection and represents conversion, network and operational losses. Storage shifts the time of delivery and incurs losses. Its charging and discharge are never added to the energy supply twice.

## Six conditional paths

| Path | Grid growth per year | Grid loss | New solar per year | Solar yield factor |
|---|---:|---:|---:|---:|
| Business as usual | 1% | 16% | 0.05 GW | 17% |
| Gradual reform | 3% | 14% | 0.12 GW | 18% |
| Gas and grid investment | 6% | 13% | 0.10 GW | 18% |
| Renewables and storage | 4% | 13% | 0.45 GW | 19% |
| Decentralised development | 2.5% | 15% | 0.60 GW | 18% |
| Comprehensive reform | 7% | 11% | 0.65 GW | 19% |

**Business as usual.** Low investment with limited additional distributed capacity; arrears can recur.

**Gradual reform.** Routine repairs and settlement bring incremental gains; network performance varies by area.

**Gas and grid investment.** Fuel delivery, overhaul and network acceptance govern the central-grid trajectory.

**Renewables and storage.** Higher solar additions require flexible capacity and replacement reserves; grid growth includes central renewables.

**Decentralised development.** New independent systems grow faster; anchor loads and equitable connection charges determine service.

**Comprehensive reform.** Concurrent payment, plant, network and access improvements. Delivery and financing risks rise with pace.

## Modeled annual delivery in TWh

Ranges reflect input sensitivities. Each is a joint downside/upside stress and has no assigned probability.

| Path | 2030, central (stress) | 2035, central (stress) | 2040, central (stress) |
|---|---:|---:|---:|
| Business as usual | 35.0 (32.0–40.0) | 37.0 (32.2–46.7) | 39.2 (32.5–54.5) |
| Gradual reform | 39.9 (34.8–45.7) | 47.0 (37.1–59.1) | 55.1 (39.6–75.9) |
| Gas and grid investment | 46.4 (40.6–52.8) | 62.5 (49.8–78.1) | 83.9 (60.8–114.8) |
| Renewables and storage | 44.9 (38.8–51.7) | 57.2 (44.9–72.1) | 71.5 (51.5–97.9) |
| Decentralised development | 42.0 (36.0–48.6) | 51.2 (39.8–64.8) | 61.0 (43.7–83.6) |
| Comprehensive reform | 53.8 (46.5–61.9) | 78.4 (61.8–98.2) | 110.9 (80.5–150.7) |

For the low stress, reduce grid growth by 2 percentage points, subject to a zero lower bound, add 3 percentage points to physical grid losses up to 25%, install 25% less distributed capacity, and deliver 85% of distributed generation. For the high stress, increase grid growth by 2 points, subtract 3 points from physical grid loss with a 4% minimum, add 25% more distributed capacity, and deliver 95% of distributed generation. The bounded downside excludes a national contraction and should be considered optimistic for a severe recession or systemic failure.

## Financing and demand tests

Cumulative illustrative independent solar installation cost equals incremental installed GW × assumed $0.9–2.0bn/GW. This deliberately broad input is an analyst assumption in constant USD and includes a generic allowance for installation. It excludes network reinforcement, storage, replacement, finance and imported inflation. The lower cost is higher than IRENA's 2024 global utility PV average ($691/kW). Nigerian household and mini-grid systems face different system sizes, taxes, construction and financing. Price specific projects before funding. The CSV gives each horizon's range. For example, under the decentralised path 3 GW is added by 2030, implying $2.7–6.0bn for this component. The accelerated-gas path separately needs fuel and firm network investment that this solar-only cost does not cover. [REN](https://www.irena.org/-/media/Files/IRENA/Agency/Publication/2025/Jul/IRENA_TEC_RPGC_in_2024_Summary_2025.pdf) [CAP](https://thedocs.worldbank.org/en/doc/2340747bcba6747a15a4ff8cba935fce-0010012025/original/M300-AES-Compact-Nigeria.pdf)

The Compact's planning table assigns $3bn to generation and $5.3bn to transmission through 2030. Those are planning needs with incomplete private estimates, against which a bottom-up pipeline can be tested. For an additional average 1 GW of gas generation, 8.76m MWh at an assumed 8 MMBtu/MWh and the April 2026 MYTO $2.18/MMBtu gives about $152.8m/year in fuel commodity value before transport, O&M, fixed capacity charges, reserves and FX. Stress a 25% rise in the unit gas price and a 20% depreciation from an assumed exchange-rate baseline separately. Their combined effect on the naira-paid gas component is 1.25 × 1.20 = 1.50, a 50% increase before hedging. [T](https://nerc.gov.ng/wp-content/uploads/2026/04/IBEDC_MYTO_APR_2026.pdf) [CAP](https://thedocs.worldbank.org/en/doc/2340747bcba6747a15a4ff8cba935fce-0010012025/original/M300-AES-Compact-Nigeria.pdf)

To explore industrialisation, suppose served demand grows 3–7% annually from an explicitly chosen base. After 15 years that means 1.56–2.76 times that base, with no claim about national demand in 2025. With a 5% growth comparator, the modelled demand multiplier reaches 2.08 by 2040. Population growth and urbanisation change location, connection needs and peak load. Longer dry seasons change hydro output, while hotter peak periods can raise cooling loads. Cost shocks, poor collections, procurement slippage, unserved demand and newly productive industries can shift outcomes in different directions. Expand the model with observed state/territory loads and time profiles as evidence arrives.

## Reliability has a separate test

Annual generation and delivered energy cannot certify that the lights stay on at night. At the original 6,500 MW annual average target, gross generation must reach 56.94 TWh. Relative to the 2025 annual observation, that is a compound increase of about 7.75% per year to 2030. None of the six central gross grid growth assumptions reaches that threshold by 2030. Some families could still see meaningful improvements earlier through dependable local service, while other communities could remain unserved despite higher national output.

Before describing nationwide reliable supply for any horizon, publish service distribution across connected households, availability at critical hours, unserved population, voltage quality, interruption duration and bill affordability. Forecasting actual service hours needs an hourly supply-demand and network model, climate and outage distributions, and independently validated parameters. The scenario outputs should be used to judge the scale and interdependence of choices.

## Reproducing a result

Use the input and result CSVs alongside the standard-library Python model in this directory. Read each result as a scenario observation scoped to the comparison above, not grid telemetry. Finance sources in the blueprint appear separately from model outputs.
