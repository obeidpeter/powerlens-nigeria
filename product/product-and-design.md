# PowerLens Nigeria product and interface specification

**Edition 1.0 (1 December 2026) · Updated for Public Edition 29 (4 December 2026).** The site lets a reader answer a specific electricity question, see the evidence behind the answer and understand its limits. It prioritises a household or business reader arriving on a phone, with offline-capable PWA tools (`/tools.html`), plain-language guides in Nigerian Pidgin, Hausa, Yorùbá and Igbo across all nine core consumer tools, and a unified local backup vault (`/my-records.html`). Researchers, journalists, civic-tech developers and public officials can reach the same underlying evidence, interactive NESI money & subsidy flows (`/money-flow.html`), CSV downloads, Atom feeds, open JSON API (`/api/v1/`), public read-only MCP endpoint (`/api/v1/mcp`) and methods without a separate membership.

> **Visual system update (Editions 12–29):** While Edition 1 launched with the warm paper palette documented in the historical table below (`#faf9f5` / Baskervville), Editions 12–29 adopted the **Grid After Dark** dark navy palette (`#091321` / `#07111f`, Barlow Condensed Bold display headings, `#50e6f2` high-contrast accents) paired with a reader-selectable **Light Theme** toggle (`#f6f9fc` / `#ffffff`, `reader-display.js`) meeting WCAG AA contrast in both themes. Public Editions 27–29 added `/money-flow.html` (*Follow the Naira* interactive SVG Sankey & What-If Policy Sandbox), `/feeder-finder.html`, `/get-a-meter.html`, `/household-power.html`, `/disconnection-check.html`, `/meter-trouble.html`, `/my-records.html`, `/state-markets.html`, `/grid-disturbances.html`, `/right-of-reply.html`, multi-month overcharge reconciliation, formal regulator petition generation, automatic Band A 7-day downgrade and 90% monthly triggers, client-side PNG/SVG fact cards, interactive DisCo head-to-head comparison, open `/api/v1/` JSON + MCP access, and CC BY 4.0 licensing.

## Questions and success criteria

| Reader task | Product requirement | Acceptance criterion |
|---|---|---|
| Understand why supply falls short | A readable lead investigation, eight interactive lessons and dated examples | The user can distinguish power in MW from energy in kWh and can follow payments from the retail bill to the wholesale invoice. A glossary and written reports are available. |
| Investigate a state | Every state and the FCT has a functioning profile with comparable survey evidence, relevant project records and explicit gaps | The selected geography matches the heading and table. Missing data has text or hatching. An industry figure measured across a DisCo remains at that geographic scope. |
| Compare places | A map, keyboard controls, 2D and raised-indicator views, and up to four independent selections | Selected states survive a shared URL. Time period and measurement definition are available on the map and comparison table. State-hosted generation is distinguished from electricity supplied to residents. |
| Verify a claim | Search by title or topic, source, year, geography and publication type | Original source links retain date and scope. Search has a clear zero-results state. External source documents are linked according to their usage conditions. |
| Compare policy choices | Seven assumption-driven calculators, six reform pathways, a proposal audit and dated commitments | A changed input produces a calculable result and invalid inputs receive a visible message. Assumptions remain distinct from measured data. |
| Trace a correction or release | A public correction-file builder and a separate staff desk with revision history | The reader can export the evidence, URL and proposed change. The staff desk can import, decide and associate an approved revision. A downloaded file still requires delivery to an editor through an established channel. |
| Publish legitimate media | Planned programmes remain labelled as planned. Staff can publish real, cleared audio, video and transcripts | Release data, dates, credits, contents and media rights can be reviewed before export. RSS and searchable transcripts operate on approved material. |
| Keep public access free | Reading and calculators require no editorial account. Private-preview access remains host-controlled. | Administrative credentials and raw personal or billing records stay outside public release files. Sponsorship is labelled and editorial approval is independent. |

A genuinely current feed requires a functioning provider, verified automated ingest, an authorised update schedule and operational monitoring. Reviewed data is labelled with its actual period. Public-domain status, a map symbol or a new report date cannot independently establish live operations.

## Information architecture

| Public route | Purpose and interactions |
|---|---|
| `/` | Lead investigation, four separately dated national indicators and entry points into the analysis, atlas and tools. |
| `/investigation.html` | Lead article explaining where technical service and payment can break down. |
| `/history.html` | Chronological reform record with an administration filter. |
| `/learn.html` | Eight lessons covering power flow, money, grid/outages, units, metering, tariffs, solar/storage and efficiency. A lesson is shareable with the `lesson` query parameter. |
| `/atlas.html` | Map, state/FCT profile, state comparison, method notes, downloadable geographic/data files. The `state`, `layer` and comma-separated `compare` query parameters retain the chosen scope. |
| `/data.html` and `/chart.html` | Dated national observations, historical series, table and accessible chart view. Select a data series by its published ID. Embed availability depends on site access settings. |
| `/solutions.html` | Search 13 technology, institutional and investment options. Expand cost basis, time frame, dependencies and trade-offs. |
| `/blueprint.html` | Browse six implementation phases and grouped proposal findings, with evidence and institutional responsibilities. |
| `/models.html` | Choose tariff, generation, reform, household, SME, solar or state planning model. Change inputs, examine method and share a scenario link. |
| `/tracker.html` | Search commitments by institution/title and filter by documented status. Owner, deadline, latest evidence and source are visible. |
| `/cases.html` | International cases with a transferable practice and conditions requiring adaptation. |
| `/future.html` | Compare six conditional pathways in 2030, 2035 or 2040. Costs refer to the stated component and model boundaries. |
| `/media.html` and `/media/feed.xml` | Programme development calendar, media publishing area and public feed for releases. Public playback requires a cleared media item. |
| `/library.html` and `/reports/` | Find sources, lessons, calculators, state profiles and reform commitments. Typical local queries such as Abuja and FCT lead to the same profile. Twelve results appear per page. Filters include a separate project-material collection. Reports provide a lighter HTML reading route. |
| `/about.html` and `/corrections.html` | Ownership and methods, rights, sponsorship disclosures and sourced corrections. |
| Private staff desk | Loopback application on the operator’s system. The public navigation leads to content. Staff sign in individually on the private host. |

Header navigation gives direct access to state atlas, data centre, reform tracker and reform blueprint. Search opens the library. The Menu gives access to all subject areas and preserves focus on Escape. The footer points to history, media, methods and corrections.

## Representative journeys

**A trader deciding what to power.** Choose “Calculate my power costs” beside the homepage investigation to open the SME tool. Enter business figures and compare the change in energy and backup spending with the value of recovered trading. Review the assumptions and retain the shareable link. For a change affecting a whole market, consult the distributed-energy solution and the rules applicable to the state.

**A secondary-school teacher discussing blackouts.** Open the investigation and then the power-flow lesson. Ask pupils how a 1 kW appliance used for two hours changes the energy bill. Use the money lesson to distinguish a household paying a supplier from a distributor settling an upstream invoice. Offer the written lesson download where classroom connectivity is weak.

**An Abuja reader checking a claim about access.** Choose FCT in the atlas and the 2021 member-access layer. Add Lagos and select the same indicator for both. Read the denominator in the legend, open the jurisdiction profile, and follow the survey. Change to the nine-state 2024 pilot layer and note where a true like-for-like comparison is unavailable. A dated grid-access survey cannot answer how many hours the reader received yesterday.

**A reporter following a policy promise.** Find the commitment by subject in the tracker. Check the public evidence for its status, institution and deadline. Follow the linked source before describing a loan, contract signature or commissioning as operational service. If the source conflicts with the record, download a correction with its evidence and arrange delivery to the editorial contact.

**A data editor publishing a correction.** Use the desk to prepare a revision against the latest approved base. Keep the old source and revision in the historical record. A different authorised editor checks the data and verifies year, jurisdiction, licence and unit. Export the release into a clean checkout and verify the public page, dashboard and downloadable files before deployment. [Editorial workflow](../editorial/README.md)

## Visual identity and implementation

The working masthead reads *PowerLens Nigeria*. The favicon and masthead icon use two pale angular strokes inside a rounded forest-green tile. The wordmark is a serif lock-up with a separate uppercase geographic identifier. The public launch naming study recommends **LightCount Nigeria** subject to clearance. Alternative mark concepts include an open lens or a simple meter dial. Test them at favicon size, in monochrome and with an accessible text name. A change of name would need one coordinated update to the masthead, page metadata, feed, editorial labels and site ownership details. [Naming study](../institution/brand-and-naming.md)

| Token or component | Implemented specification |
|---|---|
| Paper / ink | Background `#faf9f5`, main text `#202820`. Warm paper keeps the long-read layout legible. |
| Primary / muted | Forest `#173f34` for links and buttons. Secondary text `#57635c` for context and source notes. |
| Accent / divider | Burnt orange `#a14320` for section accents. Additional orange `#e48654` is available in the token set. Rules use `#d8d8ca`. |
| Type | Locally hosted Baskervville upright and italic for headlines. Inter for reading text, controls and tabular figures, including the naira sign. Tool titles scale from 34–40 px on phones to 56 px on wide screens. Long reads use 17–18 px text, a distinct introduction and a 66-character text measure, with wider tables. |
| Layout | Main shell is 92% wide, capped at 1,352 px. Narrow-screen main width is 91%. Desktop hero columns are 1:1.05, including a responsive original illustration. |
| Controls and feedback | 43 px minimum on shared primary controls, 4 px corner radius, labelled selects, focus ring in `#cf6732`, explicit selected state. Use textual errors and status messages. |
| Responsive breakpoints | At 800 px and below, direct main-nav links give way to Search and Menu. The four national indicators use two columns at 896 px and below. At 640 px and below, the hero stacks. At 770 px and below, the atlas shows the selected state finding above the map and groups secondary controls under Map tools and sharing. |
| Images and motion | Responsive 500/960 px WebP hero images with dimensions and an illustration caption. Documentary images in investigations carry a location, date, credit and licence link. Secondary images load lazily. Shared CSS honours reduced motion. |
| Interface states | Initial loading, data availability, empty results, invalid input, stale source and failed-load states get explicit labels. A failed public data fetch offers the lightweight reports route where implemented. |

## Page composition and wireframes

The accompanying two-page drawing shows the component hierarchy on wide and narrow devices. The implemented HTML and CSS are the high-fidelity reference. The wireframes use shortened text to make the order, controls and reading path visible. [Responsive interface wireframes](responsive-wireframes.pdf)

| Template | Desktop composition | Phone composition |
|---|---|---|
| Homepage | Masthead above two-column question and illustration, four indicators with sources, three research entry points, reform tools and footer. | Question and actions, illustration, 2 × 2 indicator strip, single-column features, reform links and footer. |
| Atlas | Layer and area selection above wide map and narrower profile, then state-comparison controls/table and sources. | Selection controls wrap, map precedes profile, comparison table scrolls horizontally within its own container. Either dropdown or map selection updates the same state. |
| Indicator and chart | Series and period controls, labelled plot and data table, source and download. | Labels wrap. The table keeps its units and periods and scrolls within the content area. |
| Model | Model selector, labelled adjustable inputs, results and method. | Inputs stack, outputs retain their labelled unit and sensitivity assumptions, sharing follows the recalculation. |
| Long read | Narrow readable text column, evidence and source close to each claim, tables for explicit comparisons. | Single column with responsive headings, stacked definitions, disclosure controls and inline references. |

## Chart and map standards

1. Pair every observed measure with unit, period, denominator/geography and source. Financial markers distinguish commitment, issuance, cash disbursement and verified service. A calculated value identifies its formula and measurement boundary. A modelled horizon identifies inputs and uncertainty.
2. Plot comparable units on common scales. Use numerical labels and table data for historical series. For chart shares and relative bars, state the denominator. On the homepage, commercial flow bars for September 2026 use value of energy received as 100%, billed value at 79.31% and cash received at roughly 65.35% of received value.
3. The state atlas uses five ordered green fills (`#cfe4d3`, `#9fcbb2`, `#72b091`, `#488b75`, `#24644f`), layer-specific class breaks and separate binary presence colours. A hatch identifies unavailable comparable values. Text, legend and table accompany colour encoding. A highlighted host state indicates a reviewed location or programme jurisdiction, not national-grid power delivered to that state.
4. Local boundaries load per selected jurisdiction. The 3D view projects and extrudes selected indicators. Height represents a value or selected feature category rather than terrain. Night-time illumination is a historical, indirect signal and has separate imagery years. DisCo coverage means some documented service area overlaps a state. Avoid false precision, attribution to individual households or operational critical-infrastructure detail.
5. Keep comparison selection independent from the current state profile. Present the reference-year data gaps, including limited survey coverage, alongside the exact download. A no-record result in a selective project inventory leaves open whether a project exists. [Atlas implementation](../dist/atlas.js)

## Accessibility and release evidence

WCAG 2.2 AA is a product target. Inspect semantics, focus visibility and order, keyboard interaction, input names, visible errors, motion preference, colour contrast, zoom/reflow, media transcripts and accessible tables. Useful test combinations include 320 CSS px reflow, 200% zoom, screen reader plus keyboard, and a low-bandwidth mobile connection. A passing automated check provides evidence for the conditions tested. A complete conformance claim requires human evaluation of the remaining criteria and actual published media. [WCAG 2.2](https://www.w3.org/TR/WCAG22/)

Use the master tracker for evidence status and remaining acceptance tests. The operating desk, one reviewed intake connector and immutable release bundles give a path to controlled updates. Unattended hosting, live operations data, recordings and formal name clearance each depend on a separate external step. [Master tracker](../release/master-tracker.csv)
