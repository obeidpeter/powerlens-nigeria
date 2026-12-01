# Publishing the Gudu field week

The public replay reads `dist/data/gudu-field-week.json`. Its initial status is `awaiting-fieldwork`. Phone diarists keep their entries and recordings on their own devices.

After a trader reviews the anonymous account, record their specific publication choices privately. Edit and check the entries before release. To release an approved week, set `format` to `powerlens-gudu-fieldweek-v1`, `status` to `published`, `reviewed` to `true`, and `start` to the first local date in YYYY-MM-DD format. Supply a `cases` array containing only the anonymous businesses approved for this release.

Each case uses `code` (A, B or C), `consentToPublishEntries: true` and its reviewed `entries` in the phone export format. Each event must identify the same case code and fall within the dated week. Omit identifying or unapproved material from the deployed files.

Where the speaker separately permits publication of audio and text, place the checked recording in `dist/media/gudu/`. Its case can include an `audio` object with a site-relative `src`, the checked transcript in `text`, and `consentToPublishAudio: true`. Publish the manifest and media together. Withdraw a case or recording by removing it and the associated files from the next release.
