# Editorial API and data contract

The operator API binds to loopback. Each authenticated call includes `Authorization: Bearer <personal token>`. Use `Content-Type: application/json` for JSON. The public website reads exported files over GET.

| Method and route | Operation | Permission |
| --- | --- | --- |
| GET `/api/me` | Read current staff alias and role | Active staff |
| GET `/api/revisions?pending=1&id=record-id&offset=0` | Optional pending and ID filters; up to 50 records, with author, decision, note, current revision and editable content | Active staff |
| POST `/api/drafts` | `{base,record}`. Returns `{revision,created}` | Researchers submit editorial records. Data managers submit chart, indicator, state, layer, tracker and research. Sponsors require editor/admin. |
| POST `/api/review` | `{revision,decision,note}`. Decision `approved` or `rejected`. A rejected record can be redrafted. | Different editor/admin |
| POST `/api/restore` | `{revision,base}`. Stages an older approved record against the current base. | Staff with authority for the kind |
| POST `/api/import` | CSV/TSV/XLSX body and `X-File-Name: dataset.csv`. Returns queued count. | Staff with authority for each kind |
| POST `/api/upload` | UTF-8 source report, content type `text/plain`. Returns attachment digest. | Active staff |
| POST `/api/corrections` | Reader correction JSON. Returns digest. | Active staff |
| GET `/api/corrections?offset=0` | Private queue and dispositions | Active staff |
| POST `/api/close-correction` | `{digest,note,revision}`. Use an approved revision, or null when no change applies. | Editor/admin |
| GET `/api/checks?offset=0` | Recent source checks and counts | Active staff |
| GET `/api/audit?offset=0` | Action, actor, timestamp, subject and revision | Administrator |
| GET `/api/accounts?offset=0` | Aliases, roles and access state | Administrator |

400 signals invalid data, 401 missing/inactive credentials, 403 disallowed action, 404 missing record, 409 conflicting approval, 413 excessive payload, 429 exceeded rate limit and 503 database unavailable or busy. `created:false` means another submission already covers the same content.

## Record

IDs are lowercase letters, digits and hyphens, 2–96 characters, beginning with a letter. A record retains its kind. Source URLs are absolute HTTPS with no embedded credentials. Dates are ISO YYYY-MM-DD. A null numeric value requires evidence class `Data unavailable`.

| Field | Meaning |
| --- | --- |
| `id, kind, title` | Stable identifier, content type and title |
| `summary, body` | Plain-language explanation and extended text |
| `scope, area` | national, state, fct, lga, disco, plant, international or regional. National records use Nigeria; FCT uses Federal Capital Territory. |
| `sourceTitle, sourceUrl, reportingPeriod` | Original evidence and period represented |
| `observedAt, reviewAfter` | Source observation/update date and next review due |
| `classification, licence` | Evidence class and reuse terms |
| `data` | Object specific to the record type |
| `revision, reviewedAt` | Export-generated approved version and UTC review time |
| `data.downloadPath` | Export-generated path for an originally uploaded, approved report |

| Kind | Data |
| --- | --- |
| article, state | Empty object; prose in body |
| indicator | value, unit, definition, limitation. Percentages 0–100. Optional coverage must match the dashboard denominator exactly for projection. |
| chart | unit, definition, points of {period,value}. Period labels unique. |
| layer | technology, nonnegative integer count; aggregate scope |
| research | Optional attachment digest and/or fileUrl |
| tracker | status, owner, deadline |
| sponsor | placement, disclosure, endDate |
| media | format, category, durationSeconds, credits, transcript. Audio/video require assetUrl, mime and bytes. YouTube requires youtubeId. Optional chapters of {seconds,title}, guests of {name,bio}, relatedUrls. |

Evidence classes are Verified official data, Independently corroborated information, Third-party estimate, Calculated estimate, Modelled scenario, Policy proposal and Data unavailable. Unverified claims stay in the review queue. A tracker status of Status unverified applies when evidence establishes a commitment but insufficiently documents progress.

## Public integration

`/data/editorial.json` uses `{schemaVersion:1,release,generatedAt,checks,items}`. Source checks expose source, checkedAt and ok. Items contain only approved records. Private identities, notes, tokens and audit history stay off the site.

```html
<div data-editorial-kind="article,research" data-editorial-heading="Editorial updates"></div>
<script defer src="/editorial-public.js"></script>
<section id="published-media"></section>
<script defer src="/media-player.js"></script>
```

Use `data-area="Lagos"` for a geographic slot. Each record gets `/editorial/ID.html`, with searchable transcripts for released episodes. Read-only release archives reside in `/data/releases/`.

## Relational model

`accounts` holds staff roles, access state and token digests. `revisions` stores normalized records and fingerprints. `decisions` permits one decision per submitted revision. `current_release` points to the approved revision of each public record. `uploads` holds staged UTF-8 source by digest. `audit` records operator actions; `sync_runs` records source checks. `corrections` holds reader requests, dispositions and related approved revisions. Migration 002 adds opaque reader receipts linked to corrections. Run `manage.py init` to migrate a version-1 database. The upgrade preserves staff and existing correction records.


## Reader intake service

The optional reader listener runs on a separate loopback port. The site operator proxies its three routes on the same HTTPS origin and retains the intake account credential on the host. GET `/data/correction-channel.json` advertises availability. POST `/corrections/intake` accepts correction v1 JSON with an optional reporting period and a random 32-hex-character Idempotency-Key. It returns a 48-hex-character receipt after commit. GET `/corrections/receipt/<receipt>` returns dates and the linked revision/record ID when applicable. The receiver serves no staff routes.

## Hosted corrections on the private Site

The Worker stores submissions, preliminary assessments and final editorial decisions in Sites D1. Readers submit the same v1 JSON used by the staff desk. An authenticated viewer on the same origin sends a random 32-hex-character idempotency key. The Worker commits the submission and returns a 48-hex-character receipt. Retrying the same key and payload returns the same receipt. Receipt holders can see the arrival, assessment and closure dates and the editor’s public explanation. An amendment also links to the published page. The submission and internal review notes stay in the private queue.

The owner-only dashboard is under `/corrections/review`. Its list and triage routes require the platform-verified reviewer identity and a matching server-side owner email. The Site MCP tools `list_powerlens_corrections` and `triage_powerlens_correction` use the same check. The latter records a private evidence assessment against an expected record version. A conflicting update returns a stale-version error. After assessment, the designated owner can send a same-origin browser POST to `/corrections/close` with the receipt, expected version, outcome (`amended` or `no_change`), and `publicNote`. Amendments also require `publishedPage`, a local page in the released site. The closed queue retains the decision and marks the case as final. The agent’s tools continue to handle preliminary review.
