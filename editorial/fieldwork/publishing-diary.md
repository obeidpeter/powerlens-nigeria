# Publishing the Gudu field week

The public replay reads `dist/data/gudu-field-week.json`. Its initial status is `awaiting-fieldwork`. Phone diarists keep their entries and recordings on their own devices.

After a trader reviews the anonymous account, record their specific publication choices privately. Edit and check the entries before release. To release an approved week, set `format` to `powerlens-gudu-fieldweek-v1`, `status` to `published`, `reviewed` to `true`, and `start` to the first local date in YYYY-MM-DD format. Supply a `cases` array containing only the anonymous businesses approved for this release.

Each case uses `code` (A, B or C), `consentToPublishEntries: true` and its reviewed `entries` in the phone export format. Each event must identify the same case code and fall within the dated week. Omit identifying or unapproved material from the deployed files.

Where the speaker separately permits publication of audio and text, place the checked recording in `dist/media/gudu/`. Its case can include an `audio` object with a site-relative `src`, the checked transcript in `text`, and `consentToPublishAudio: true`. Publish the manifest and media together. Withdraw a case or recording by removing it and the associated files from the next release.

## Publishing the five-trader cost edition

The five-trader project has its own workbook and public edition at `/gudu-report.html`. Its device export contains coded daily observations. Keep that private export outside the site repository.

After the seven dates have passed in Abuja, have participants check their figures, any missing days and the exact wording of any proposed anonymous account. If an observation or quotation changes, obtain fresh permission for the revision. To withdraw a case, remove it from the workbook, then replace earlier private backups and review packets. The five-person edition requires five enrolled participants.

Use **Download owner-review packet** for the public-page handover. Check the reporting dates, contributing trader count, recorded-day denominators, missing days, and receipt, log and estimate categories against the participant-approved records. Review each cleared quotation for identifying details in the context of this market. Ask the reporter to revise and reconfirm any material that needs changing.

When the owner approves the packet, run `node scripts/publish-gudu-report.mjs --approve /path/to/review.json` in this project. It replaces the edition section of the existing report page. Preview it, verify that only the approved aggregate and cleared anonymous accounts appear, and deploy the reviewed site using the usual release workflow.
