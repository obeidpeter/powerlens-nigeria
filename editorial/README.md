# PowerLens editorial desk

The private newsroom lets staff work in a browser. Approved changes become an inspectable static publication bundle. The public website never receives the newsroom database or staff credentials.

## Start the desk

Use a POSIX host with Python 3.11 or later and SQLite. Tests ran on Python 3.12. From the project root:

```sh
cd editorial
umask 077
mkdir -p private
python manage.py init
python manage.py issue research-desk researcher --token-file private/research.token
python manage.py issue review-desk editor --token-file private/review.token
python manage.py issue source-intake data_manager --token-file private/intake.token
python manage.py serve --port 8124
```

Open http://127.0.0.1:8124 on the same computer. Issue each person their own token and deliver it by an authenticated private channel. Use individual aliases for actual staff. The names above illustrate local setup. The host operator can issue an administrator with `manage.py issue ACTOR admin --token-file NEW_PATH`, rotate credentials by issuing the same actor to a new file, or deactivate them with `manage.py disable ACTOR`. Rotation invalidates the old token immediately. Administrators can list accounts at the desk; host access controls issuance.

The database defaults to `private/editorial.sqlite`. The environment variable `POWERLENS_DB` or global option `--db PATH` selects another location. Keep the private directory on an encrypted, restricted host volume outside the web root.

## Publish

1. A researcher signs in and chooses a content type. Record the geographic scope, source, reporting period, observation or check date, next review date, licence and evidence class. New records use base revision 0. To correct a record, open its history and choose “Prepare a revised draft”.
2. A different editor or administrator verifies the original evidence, unit, dates and permissions. Record a review note. For allegations, seek documentation and a response. For sponsorship, confirm the label, placement, disclosure and expiry. A concurrent approval requires the other draft to be resubmitted against the new base.
3. An authorised operator exports into a clean staging checkout. Set `SITE_ORIGIN` to the origin of the target edition.
   
   ```sh
   python manage.py check
   python manage.py export --dist ../dist --origin "$SITE_ORIGIN"
   python -m unittest -v test_editorial
   ```
4. Preview the result, verify source links, inspect the staged diff and deploy the complete static bundle using the project's release procedure. Database approval and hosted release carry separate dates. The export command produces files locally.
5. Select an older approved revision and “Stage this historical version for review” to restore it through a new independent decision. The audit history retains the correction. Use the main site's version history for whole-site rollback.

## Content management

| Type | Publication and controls |
| --- | --- |
| Article | Summary, method, source, body, scope and a canonical `editorial/ID.html` page |
| Indicator | Numeric observation or stated gap, unit, definition, limitation and review date |
| State | Sourced state or FCT update. Scope and area names must agree. |
| Layer | Aggregate public facility count by nation, region, state or FCT. Boundary and tile replacements use the atlas validation and deployment procedure. |
| Tracker | Named institution, deadline or explicitly unspecified deadline, evidence and one of ten progress statuses |
| Chart | One unit and definition, dated points, accessible data table and revision history |
| Research | Source link or a licensed text report. The upload digest goes into `data.attachment`. External PDFs use an approved HTTPS `fileUrl`. |
| Media | Licensed recording or YouTube ID, duration, chapter markers, credits, transcript, guest bios and supporting links |
| Sponsor | Disclosed placement with expiry date. Editor/admin submission and independent review. Set the public slot with `data-editorial-kind="sponsor"`. |

`dist/data/editorial.json` contains one current approved version per record. Immutable JSON snapshots and searchable HTML pages accompany the bundle. A reviewed national indicator replaces the same dashboard ID only where its documented coverage and unit match. Set the optional data field `coverage` to the literal published geography (for example, `Nigeria, population` or `Nigeria, national grid`). A missing new observation leaves the last verified dashboard value in place. The earlier edition is archived and the revised value receives its own source reference. Fixed editorial headlines and research narratives are maintained in the primary site source.

The RSS 2.0 feed at `dist/media/feed.xml` includes approved enclosure URLs, stable episode links and publication dates. The player provides transcript search, controls, seekable chapters and click-to-load YouTube. Hosting recordings, obtaining consent and directory submissions are separate publisher actions.

## Source intake

CSV, TSV or one values-only XLSX worksheet can import up to 1,000 records. Download the header template in the intake pane. Use ISO dates as text, a JSON object for `data` and the current base revision in each row. A failed row rolls back the batch. Repeated identical records produce no new revisions. UTF-8 report uploads are limited to 250 KB. Original recordings and PDFs stay at an approved source or publisher URL.

The World Bank connector queries EG.ELC.ACCS.ZS for Nigeria. It checks the origin of redirects, geographic scope, indicator ID, year uniqueness, page completeness and percentage bounds. On 1 December 2026 the real endpoint returned 66 rows and 35 non-null observations for 1990–2024. Its dataset update was 11 November 2026. The date describes the provider API version and can differ from the publication date of an estimate. The original response, hash and validation receipt are in `source-baseline/`. The derived public download is `../dist/data/wdi-access.csv`. The underlying indicator carries CC BY 4.0. [World Bank indicator metadata](https://data.worldbank.org/indicator/EG.ELC.ACCS.ZS?locations=NG) · [API guide](https://datahelpdesk.worldbank.org/knowledgebase/articles/898581-api-basic-call-structures)

```sh
python manage.py queue-wdi-snapshot source-baseline/wdi-access-response.json --token-file private/intake.token
python manage.py sync-wdi --token-file private/intake.token
```

The first command reproduces the recorded intake. The second fetches the live provider endpoint and writes a timestamped source check. New observations enter the review queue. A timeout, missing observations or invalid response preserves published values. Following export, affected public records show an availability warning alongside their last approved value. The client also compares the reader’s date with `reviewAfter`. Review the source’s publication frequency before declaring a record stale.

To run periodic checks on a durable host, adapt the service and timer under `ops/`. They queue drafts weekly and retain errors for review. No timer is activated on the hosted static edition. Assign named editors to quarterly PDFs, state orders and financial commitments. Track approvals, cash disbursement and commissioning as distinct events.

## Reader corrections

On the private static site the form offers a local JSON file. The reader can hand it to the person who shared the edition. Editors import the file and link their decision to an approved revision where appropriate. The same correction is deduplicated.

An operator can connect the site to the reader intake service. Choose the responsible editor and retention policy before opening it. Back up existing databases, run `manage.py init` to apply the receipt migration, then use a restricted host token for the intake service:

```sh
python manage.py serve-receipts --port 8125 --origin "$SITE_ORIGIN" --token-file private/reader-intake.token
```

On the site's HTTPS origin, direct only GET `/data/correction-channel.json`, POST `/corrections/intake` and GET `/corrections/receipt/<receipt>` to the loopback reader service. Keep the staff service private. Preserve the browser Origin header. Use the host's ordinary per-client request limits. The service identifies itself to the form. The static capability file offers offline preparation when the reader service has not been connected. The hosted private edition has no staffed receiving channel.

The server commits each submission before issuing a private receipt. A retry reuses the submission reference. The holder of the receipt can check whether review is open or closed and follow an approved revision once it appears in the published edition. Private submission text, staff identities and internal disposition notes are kept in the newsroom. Reviewers can close an unchanged claim with a reason. The form separately directs electricity-service issues to suppliers and the applicable regulator.

## Operation and recovery

Keep SQLite and its WAL on reliable local disk. Daily online backups, encrypted restricted off-host copies and monthly restore exercises protect the review record. Use a new filename for each backup:

```sh
python manage.py backup private/edition-daily.backup
python manage.py --db private/edition-daily.backup check
python manage.py --db private/edition-daily.backup export --dist private/restore-check --origin "$SITE_ORIGIN"
```

Test recovery in a separate directory and compare release hashes. For an actual disaster, stop writers, preserve the current database and WAL evidence, place the verified backup in a new private directory and change the service’s database path after owner approval. Revoke credentials if a backup was compromised.

For multiple staff, run the desk on an organisation-controlled host with a managed VPN or individual SSH port forwarding; keep the HTTP interface bound to loopback. The host operator must provision authenticated remote access, OS patches, volume encryption, alerts for disk and timer failures, daily backups, and access reviews. Run the suite after updates. Monthly, compare a sample of published data with original sources, clear correction dispositions and restore a backup.

Optional interaction checks include `node verify_ui_dom.cjs` with jsdom 26+ on the Node module path and `python verify_desk_ui.py` with Playwright and an installed Chromium. The first passed against the real temporary HTTP service; the local graphical engine was unavailable.

See `API.md` for field and permission contracts, `ASSESSMENT.md` for evaluated controls and residual requirements, and `ops/` for optional durable-host configuration. The release includes no staff tokens or production database.
