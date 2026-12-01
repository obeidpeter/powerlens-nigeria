# Durable host configuration

The service files target a Linux host with systemd, an organisation-controlled service account named powerlens-editorial, a read-only application checkout under /opt/powerlens and encrypted private storage. Configuration is shipped for the operator; these services have not been installed remotely.

1. Provision an unprivileged service account, local Python 3.11+ and an encrypted restricted volume. Verify the service account can read the code and write only its private database directory. Use /var/lib/powerlens-editorial with mode 0700.
2. Initialise using the target database path as the service user. Issue individual human accounts and a data_manager intake credential. The timer uses systemd LoadCredential to read the latter from /etc/powerlens/intake.token. Place this token on the target host with mode 0600 and root ownership. No example secret is supplied.
3. Review the unit paths against the host. Install the units with the host operator's approval and reload systemd. Start the editorial desk first. Verify it listens only on loopback and that staff access it through approved SSH forwarding or an equivalent private transport.
4. Manually run powerlens-source-check.service. Confirm the source receipt and new pending drafts in the authenticated console. Only then enable powerlens-source-check.timer. Its proposal is weekly on Monday at 07:00 Africa/Lagos with up to ten minutes of jitter. This is a source discovery check; annual WDI measurements remain annual.
5. Subscribe the designated data editor to failed-unit alerts. When a source goes down, verify the check in the UI, export the status alongside the last verified value, and rerun only after the error is understood. A separate editor must approve new observations.
6. Test restoring a backup on a separate path. Document the host owner, staff access route, storage retention, escalation contact and deployment reviewer in the organisation's private operating record.
