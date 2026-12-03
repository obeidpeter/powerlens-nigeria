# Source copies and link checks

Run `python scripts/source_archives.py weekly` once a week from any directory. It checks one URL per source, tests the external copies and verifies the checksums of local copies. It writes a dated link report and refreshes the reader-facing coverage page. A nonzero exit means a cited source has neither a reachable publisher page nor a working archived copy. Network refusal or timeout calls for a second delivery route before treating a publication as withdrawn.

For the offline release check, run `python scripts/source_archives.py build --strict-links --require-98`. This checks the known routes and the overall coverage threshold independently. The denominator includes records that expressly document missing evidence. Inspect link-check dates before marking the weekly check complete. The current report includes separate independent web retrievals where initial automated requests were refused. New weekly runs record their own observations.

`verified-copies.json` describes public third-party deposits and immutable, attributed files in `dist/data/source-archives`. An archive is the referenced article, report or underlying data, accessed at a separate location. Match the publisher, title, dates and record locator. If original file hashes are available, check them. Downloaded archive files must carry a specific reuse basis and retain their source, retrieval date and checksum. Files can be superseded with a new checksum and path. Retain the old files for existing links.

`copy-gaps.json` describes why individual sources lack a verified copy. The coverage page counts source addresses without fragments once while retaining every record in its denominators. Atlas coverage gaps without a source address remain visible.
