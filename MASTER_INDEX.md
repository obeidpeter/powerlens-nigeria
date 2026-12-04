# PowerLens Nigeria project index

**4 December 2026 · Public Edition 28 (CC BY 4.0 for PowerLens text, tables and data)**

Start with the sector study for the evidence, the national blueprint for the policy decisions, or the operating handbook for the practical launch and funding plan. Run `npm run dev` (Node.js 24+ and Python 3.12+) to preview the full Worker locally, `npm run build` to build `dist/server/index.js`, and `npm test` to run all Python and Node.js verification suites. See `release/operating-guide.md` and `.github/workflows/ci.yml` for full commands.

## The decision documents

| File | What it contains |
|---|---|
| research/Nigeria_Electricity_Sector_Study.docx | The five-administration history, evidence on finance and service delivery, systems diagnosis and international comparison |
| research/human-impact.md | Report on household costs, the Abuja market and cold chain, firms, hospitals, education and the coverage of electrification programmes |
| blueprint/01_National_Reform_Blueprint.docx | Independent phased plan, owners, milestones, financing, consumer protections and delivery conditions |
| blueprint/04_Proposal_Audit.docx | What the original proposal gets right, what needs revision and what the public record cannot establish |
| blueprint/02_Solutions_Assessment.docx | Thirteen technology, service and institutional options with cost, timing and adoption gates |
| blueprint/03_Electricity_Futures.docx | Six pathways at three horizons, model inputs and conditional cost and energy results |
| institution/PowerLens_Operations_Handbook.docx | Naming, governance, editorial charter, partnership access, launch and income assumptions |
| institution/PowerLens_Operating_Budget.xlsx | Editable low, medium and ambitious financial models across three years |
| institution/PowerLens_Podcast_Handbook.docx | Twenty commissioning briefs and the scripts and interview questions for the first five |
| product/responsive-wireframes.pdf | Desktop and mobile interface sheets |

## Data and geography

| Location | Use |
|---|---|
| release/source-register.csv | Consolidated register of source uses, publication dates, reporting periods, geographic coverage, methodology, limitations and usage notes. The same source can support different claims. |
| research/*.csv | National indicators, historical series, chronology, reform tracker, eleven distribution companies, international cases and citations |
| blueprint/*.csv | Claim audit, reform and scenario evidence, solutions matrix, input assumptions and 18 model outcomes |
| dist/data/atlas-state-indicators.csv | State member and household survey measures, historical census and modelled solar variables |
| dist/data/atlas-data-gaps.csv | Indicators by state, known gaps and acceptable geographic alternatives |
| dist/data/atlas-public-assets.csv | Documented regional infrastructure evidence and project scope |
| dist/data/atlas-boundaries.geojson and dist/data/atlas-lga/ | Simplified polygons with source attribution. Local files load on demand. |
| dist/data/atlas-states.json and atlas/README.md | State profiles, detailed layer definitions, sources, rights and rebuilding guide |
| dist/data/global.json and dist/data/blueprint.json | Versioned public national evidence, reform evaluations and pathways |
| dist/data/distributor-tariffs.csv, state-tariffs.csv and energy-caps.csv | NERC nationwide MYTO tariffs, Electricity Act 2023 state-regulator tariff orders (including Enugu EERC) and December 2026 feeder energy caps |
| dist/data/disco-quarterly.csv, grid-disturbances.csv and right-of-reply.csv | Six-quarter DisCo scorecards (2025 Q1–2026 Q2), national grid collapse ledger and institutional right-of-reply tracker |
| institution/*.csv | Budget inputs, drivers, finance controls, annual balances, source register and calendar |

## Product, operation and verification

- **dist/** contains the working HTML/JS frontend, all public data and diagrams, static profiles for 37 areas, downloadable research, published media reader and source index. **dist/reports/index.html** is its lightweight research reading room.
- **research/**, **blueprint/** and **institution/** contain the editable original manuscripts and sources. Source links refer to the original publishers.
- **product/** documents the product requirements, navigation, user journeys, visual system and technology decision record.
- **editorial/** contains the private staff portal, API, data validators, SQLite migration, publication workflow, source capture and host templates. Its README explains how to initialise a clean instance and issue credentials.
- **models/** documents assumptions and numerical tests. The public model implementation is in dist/model-engine.mjs. The model methods and education handbook are available in dist/data/.
- **atlas/** contains reproducible geographic processing and validation. **tests/** checks links, assets, semantics, source references and route coverage.
- **scripts/** generates public article pages, the search catalogue, the consolidated register and the scope tracker. **release/** contains the release status, operating guide, recorded test results, browser checks, detailed backlog, evidence gates and acceptance ledger. **release/file-inventory.csv** lists every packaged file with its purpose and size.
- **.openai/hosting.json** binds the edition to its managed Site. It is not a credential. No private database, staff tokens, raw personal messages or real sponsor/guest accounts are packaged.

## Reading the completion score

The 37 requested deliverables receive a weight of 3 for core research, trust, geographic, technical and release dependencies, 2 for remaining research/design/software deliverables and 1 for media and business plans. Each has four explicit acceptance gates in release/acceptance-gates.csv. The weighted score is the sum of passed gate fractions multiplied by those weights, divided by 78 available points. The recorded result is 68 of 78 points, or 87.2%. It measures delivery of this edition. The separately itemised launch conditions still apply. The detailed requirement register records full, partial and open coverage across the prompt.
