# Public edition status (Edition 28 current · Edition 22 archive preserved below)

**Public edition 28, 4 December 2026.** PowerLens text, tables and data compilations are published under **CC BY 4.0** (`release/licence.json`). [See the full edition history and change log](/changes.html).

## Added since Edition 22 (Editions 23–28)

- **Edition 28 (4 December 2026):** **Unlawful Disconnection & Reconnection Rights Checker** (`/disconnection-check.html`); **Prepaid Meter Trouble & Debt-Migration Diagnostic** (`/meter-trouble.html`); **Multi-Month Overbilling & Section 36 12-Month Average Dispute Calculator** on `/estimated-bill.html`; **Formal NERC Forum Office / SERC Petition Generator** on `/complaint-record.html`; **Automatic Band A 7-Day Downgrade & Order `NERC/2023/003` 90% Monthly Compensation Detector** on `/supply-diary.html`; **Hausa, Yorùbá, Igbo and Nigerian Pidgin** plain-language guides across all nine core consumer tools; **Unified Local Backup & Restore Vault** (`/my-records.html`); **Client-Side Attributed PNG/SVG Fact Cards** on Feeder Finder, DisCo Scorecard, State Markets and Grid Collapse Ledger; **Interactive DisCo Sorter, Loss-Gap Column & Head-to-Head Comparator** on `/distributors/`; **State Electricity Market Transition Tracker** (`/state-markets.html`, CSV/JSON); **Multi-Month Feeder Cap History & Spike Diff View** on `/feeder-finder.html`; **Open JSON Lookup API (`/api/v1/`) and Public Read-Only MCP Server (`/api/v1/mcp`)**; plus a weekly **Source Freshness & Link-Rot Watchdog** (`.github/workflows/source-watchdog.yml`), deterministic **Monthly NERC Cap Importer** (`scripts/import-energy-caps.py`), and Node 24-native `@v7` GitHub Actions.
- **Edition 27 (3 December 2026):** Unified **Find My Feeder** (`/feeder-finder.html`) across all 2,309 NERC feeders with one-click pre-filled handoffs; **State Electricity Regulator Tariff Orders** (`research/state-tariff-orders.json`, starting with Enugu EERC `EERC/ORDER/2025/004` vs. NERC federal benchmark); **How to Get a Meter — MAP & MAF Check** (`/get-a-meter.html`, covering Order `NERC/2026/121` free MAF meters and 10-working-day MAP windows); **Generator vs. Solar Household Surge Check** (`/household-power.html`); **National Grid Disturbance & Collapse Ledger** (`/grid-disturbances.html`); **Public Right-of-Reply Tracker** (`/right-of-reply.html`); **multi-case complaint storage** with a **15-working-day / 30-day NERC escalation countdown** and WhatsApp sharing across six consumer tools; **Nigerian Pidgin plain-language guides** on the four core bill/outage tools; plus GitHub Actions CI (`.github/workflows/ci.yml`), R2 asset-offload support in the Worker, cross-platform build/test scripts, and a D1 ↔ SQLite newsroom reconciliation bridge (`editorial/d1_bridge.py`).
- **Edition 26 (3 December 2026):** Nationwide MYTO tariffs for all 11 DisCos, six-quarter DisCo scorecards (`2025 Q1–2026 Q2`), December 2026 unmetered energy-cap check (`/estimated-bill.html`), supply-hours diary (`/supply-diary.html`), Atom feeds, column-for-column data dictionary, PWA home-screen install and CC BY 4.0 licensing.
- **Editions 23–25 (3 December 2026):** Separated Atlas destinations, everyday-question library search, shareable market power options, five-trader Gudu field sheets and slow-network performance benchmarks.

---

# Public edition 22 archive

This archived edition note records the site as it stood on 3 December 2026. [See the current public edition and change log](/changes.html).
**Public edition 22, 3 December 2026. National indicators reviewed 1 December 2026. Independent reader and device validation remains open.**

The website connects three questions. How much electricity is generated and paid for? Who receives service, and how do we know? Which improvements could change the bill and the hours of supply for users? A secondary school reader can begin with the lead explainer. A policymaker or investor can follow its evidence into the data, source registers and audit.

Edition 22 asks for the meter location and supplier on a prepaid receipt, and carries each shop’s shift into solar quotes. The homepage opens the lead explainer directly and fits phone-width screens. The Tools directory includes cost per sale and market power comparisons. Readers can search the Source Register before its featured comparison. Ogun’s complaint guidance links both official statements. The six Grid After Dark features now have individual share previews.

Edition 21 redesigns six Grid After Dark pages. On the [Abuja receipt](/receipt-check.html), select a line to see how ₦10,000 becomes 40.00 kWh. In the [shop planner](/service-window.html), edit a tailoring shift and compare the power it needs. Choose a place in the [Atlas](/atlas.html) to find its electricity supplier, regulator and complaint route.

Trace the [Zungeru timeline](/history/zungeru.html) from construction agreement to first grid export. Compare the [Series 2 bond citations](/evidence-register.html) to see why the source changed while the amount stayed the same. The [metering episode](/media/metering-rollout.html) has audio chapters, a searchable transcript and links to the monthly NERC tables.

Edition 20 introduced guided search, an annotated fictional receipt with a local complaint record, appliance schedules for a working shift, source register edition comparisons and shareable promise tracker filters. That edition also added dated Abuja tariff coverage, petrol-generator scenarios, supplier and regulator directories, archived-source links where available, and the national indicator review calendar. Reading pages support script-free access and selected tools can reopen offline.

## Available in this edition

- Five linked presidential chapters from 1999 bring together 23 dated policy, finance, infrastructure and service records. Follow Zungeru across three presidencies. Historic budget coverage is partial.
- A national data centre with 26 indicators and eight historical series. The Intelligence finance brief compares two quarters using 26 source-linked observations. Monitor follows 36 milestones across 16 commitments, programmes, awards and sites.
- All 36 states and the FCT, 774 local boundaries and 23 selectable atlas layers. Compare up to four jurisdictions and check 19 indicators against the published coverage for each place. Regional terrain, night illumination, settlements, solar yields and documented infrastructure categories complement household surveys. State-hosted generation, DisCo service territories and state service remain distinguished.
- Independent review of 31 groups of claims in the attached proposal, 13 solution portfolios, six implementation phases and 18 horizon/scenario combinations. The model retains its cost perimeter and uncertainty assumptions in CSV.
- Seven sector calculators and a shared-market comparison let readers test hourly service, annual cost and who pays under three supply options. Eight education lessons accompany the models. The first metering film and narrated podcast are released with captions, transcript and data. Twenty commissioning briefs and five scripts remain available for future production.
- A shared evidence register connects the six products with original documents, observation dates, geographic scope and permanent links to the cited edition.
- A locally runnable editorial service with role checks, independent review, versioning, a real World Bank intake and source-failure handling. The public reader site and the restricted newsroom have separate deployment instructions.

## What the founding team still needs

The naming review found an electricity service already using PowerLens. The working site keeps the familiar project title. LightCount Nigeria is the recommended alternative to submit for formal clearance. The domain check is a dated lookup. The founder has not bought a domain, incorporated an entity or appointed an oversight body in this project.

The proposed low-cost operating case needs ₦17.92 million in year one. The model includes ₦2.82 million of possible income, leaving ₦15.10 million to finance if that income materialises. With no receipts the full cash cost needs financing. The three-year workbook has editable inputs, uncommitted income and a reserve calculation. The operation needs a funded editor, independent reviewer and named technical owner for independent editorial operation.

No consistent audited federal-plus-state electricity spending series was located across five administrations. The historical report gives specific appropriation, disbursement, spending and project examples and distinguishes them. Private-, captive- and off-grid generation are outside multiple national series. State-wide reliability, outage duration and retail tariffs cannot be inferred from a distribution territory. The site uses source-defined coverage or records the gap.

The earlier readiness assessment listed dependencies including on rights clearance, provisioned staff identities and hosting, operational backups, a public correction address, and independent review of permissions, security, accessibility and mobile performance. For recordings it needs real participants, consent, audio files and checked transcripts. Infrastructure mapping remains regional or state-scale. Local street-level operational detail is outside the published atlas.

## Using the release package

Read MASTER_INDEX.md first. Open the public site or serve the dist folder using the command in release/operating-guide.md. The master tracker covers all 37 requested deliverables. The detailed register covers 71 finer requirements, identifies evidence and assigns open work. Check the source register and downloadable datasets when citing a figure. The archived materials remain editable independently of the running website.
