# Operating and release guide
**December 2026**

## Run the public site

From the project root, run `npm run dev` with Node.js 24 or later. This builds the Worker, serves the reader pages and keeps a local SQLite corrections database in `.sites-runtime/`. The development server strips identity headers, so reviewer-only operations require the authenticated hosted site. Make a production build with `npm run build`. The Sites deployment applies the checked-in Drizzle migrations to its D1 database.

To read just the static edition, serve the public documents over HTTP with Python 3. The hosted corrections queue and its receipt pages use the Worker.

```sh
python3 -m http.server 8080 --bind 127.0.0.1 --directory dist
```

A prebuilt public edition is included. Rebuilding research pages uses Python 3 and Pandoc. If regenerating from origin datasets, consult the atlas build instructions for Python GDAL, GIS input ZIPs, PDF parsing and source hashes. Normal site reading has no external package dependency. Do not run the project root as a public document directory.

## Edit or restore

After a national series changes, update the dated source register and the matching published CSV. Run `python scripts/catalogue.py` to rebuild the search index and archive the chart edition, then `python research/validate-national-data.py` to check that the inputs, downloads and archived series agree. Keep earlier chart and shared evidence editions so readers can reopen their citations. After the state or project records change, regenerate the profiles with `python atlas/build_profiles.py` before rebuilding the shared register. Run `python scripts/source_register.py` after national or state source changes.

Run the private newsroom separately, following editorial/README.md. Its console, user setup, schema migration and authentication are documented there. Service unit samples, environment template and the optional source-check timer are in editorial/ops. Operator-created tokens, database files and backups belong outside the website and source archive. Use a genuine editor account and separate reviewer. Import, approve, export to a staging directory, compare the proposed version, then publish.

A Word report is an editorial distribution format. Its paired Markdown is used for website publication. After revising research content, update the dated source register and regenerate the relevant public files. The catalogue indexes internally authored reports and links to third-party documents. Rights for each external source travel with the registers.

```sh
python3 scripts/pages.py
python3 scripts/build-history.py
python3 scripts/build-monitor.py
python3 scripts/render-intelligence.py
python3 scripts/build-evidence-register.py
python3 scripts/source_register.py
python3 scripts/catalogue.py
python3 scripts/tracker.py
python3 tests/site_checks.py
node --test models/test-models.mjs
python3 atlas/test_atlas.py
python3 research/validate-national-data.py
python3 blueprint/verify_scenarios.py
```

Run the newsroom tests from the editorial directory using `python3 -m unittest -v test_editorial`. Its documentation gives the JavaScript DOM integration command. The included acceptance ledger records the evidence for this edition only. Re-evaluate the criteria for a new release before regenerating the weighted score.

## Deploy the managed Site

The tracked `.openai/hosting.json` selects the existing PowerLens Site, the `DB` D1 binding and its MCP capability. After regenerating the reader pages, run `npm run build` and `node --test tests/worker-assets.test.mjs tests/hosted-corrections.test.mjs`. The build embeds the approved reader files in `dist/server/index.js` and stages the hosting manifest and Drizzle migrations in `dist/.openai/`. Package that exact pushed revision and publish through the managed Sites workflow to the existing audience. Store the authorized review account in the server-side `POWERLENS_REVIEW_OWNER_EMAIL` setting.

After publication, confirm the homepage, state directory, data centre, library, downloads and a calculator. Check the corrections channel, an authorized review session and its receipt workflow. Previous static releases remain available in their archived versions. Access for additional readers requires a separate audience decision.

## Standalone static export

An HTTPS static host can serve the reader documents and assets from `dist/`. Copy the public files into a separate directory, omitting the Worker build directory `server/` and all dot-directories including `.openai/`. Keep `data/correction-channel.json` set to `{"enabled":false}` for this export. Readers can download a correction file locally. The managed edition provides D1 intake, receipt tracking, the review queue and its MCP tools.

Preserve filenames, query strings and directory index pages. When moving to a different origin, update the canonical URLs, sitemap and feed generators before rebuilding. Configure the host to serve JavaScript modules, fonts, GeoJSON, documents and media with their appropriate content types.

## Backups and a failed update

Keep an encrypted off-host backup of the editorial database and restricted uploads, plus the public version/commit and signed-off manifests. Follow editorial/README.md for a consistent SQLite backup and restore, then test a read and approved-record export. Retain previous public editions and original source-review notes. After a failed ingestion keep the last reviewed values, surface the error and open a dated review item. If publication is corrupted, redeploy the previous verified archive, then compare a restored staged version before switching traffic. Verify local credentials were not reintroduced into dist.

## Maintenance

Check failed imports and reader corrections each working day. Inspect release freshness weekly. Each month reconcile dated national values, DisCo coverage and regulator orders, then spot-check source links. Quarterly, rerun mobile and accessibility checks, restore backups, refresh geographic and sponsorship rights and record the public corrections ledger. Review annual institutional independence and funding concentration with the governing body. The institutional operating handbook assigns the fundraising and editorial separation.
