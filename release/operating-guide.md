# Operating and release guide
**December 2026**

## Run the public site

Extract the project archive. In its top-level PowerLens_Nigeria directory run the following with Python 3. Open the displayed local address. The server serves only the dist tree. Data and module fetches require HTTP.

```sh
python3 -m http.server 8080 --bind 127.0.0.1 --directory dist
```

A prebuilt public edition is included. Rebuilding research pages uses Python 3 and Pandoc. If regenerating from origin datasets, consult the atlas build instructions for Python GDAL, GIS input ZIPs, PDF parsing and source hashes. Normal site reading has no external package dependency. Do not run the project root as a public document directory.

## Edit or restore

After a national series changes, update the dated source register and the matching published CSV. Run `python scripts/catalogue.py` to rebuild the search index and archive the chart edition, then `python research/validate-national-data.py` to check that the inputs, downloads and archived series agree. Keep earlier chart editions so readers can reopen their citations. Run `python scripts/source_register.py` after national or state source changes.

Run the private newsroom separately, following editorial/README.md. Its console, user setup, schema migration and authentication are documented there. Service unit samples, environment template and the optional source-check timer are in editorial/ops. Operator-created tokens, database files and backups belong outside the website and source archive. Use a genuine editor account and separate reviewer. Import, approve, export to a staging directory, compare the proposed version, then publish.

A Word report is an editorial distribution format. Its paired Markdown is used for website publication. After revising research content, update the dated source register and regenerate the relevant public files. The catalogue indexes internally authored reports and links to third-party documents. Rights for each external source travel with the registers.

```sh
python3 scripts/pages.py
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

## Deploy the static frontend

Use the tracked static hosting manifest in the existing managed Site, or upload the **contents of dist** to an HTTPS static host that handles index.html for directories. Preserve filenames, subdirectories and query strings. For another host change the configured origin in scripts/pages.py, scripts/catalogue.py and editorial export settings, then rebuild canonical URLs, sitemap and RSS. Configure correct HTML, SVG, JS, MJS, JSON, GeoJSON, media and font MIME types. Apply compression and release-aware caching. A new staff service requires separately managed restricted hosting and secrets.

Validate the home, static state directory, data centre, library, media and one model after deployment. Check the provider's access setting. An owner-private review site still requires the owner's account. Public availability is an explicit launch decision and needs the editorial, rights and organisational gates in the backlog.

## Backups and a failed update

Keep an encrypted off-host backup of the editorial database and restricted uploads, plus the public version/commit and signed-off manifests. Follow editorial/README.md for a consistent SQLite backup and restore, then test a read and approved-record export. Retain previous public editions and original source-review notes. After a failed ingestion keep the last reviewed values, surface the error and open a dated review item. If publication is corrupted, redeploy the previous verified archive, then compare a restored staged version before switching traffic. Verify local credentials were not reintroduced into dist.

## Maintenance

Check failed imports and reader corrections each working day. Inspect release freshness weekly. Each month reconcile dated national values, DisCo coverage and regulator orders, then spot-check source links. Quarterly, rerun mobile and accessibility checks, restore backups, refresh geographic and sponsorship rights and record the public corrections ledger. Review annual institutional independence and funding concentration with the governing body. The institutional operating handbook assigns the fundraising and editorial separation.
