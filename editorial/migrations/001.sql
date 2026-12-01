CREATE TABLE accounts (
  actor TEXT PRIMARY KEY, role TEXT NOT NULL CHECK (role IN ('admin','editor','researcher','data_manager')),
  token_hash TEXT UNIQUE NOT NULL, active INTEGER NOT NULL DEFAULT 1, created_at TEXT NOT NULL
);
CREATE TABLE revisions (
  rev INTEGER PRIMARY KEY, record_id TEXT NOT NULL, base INTEGER NOT NULL, payload TEXT NOT NULL,
  fingerprint TEXT NOT NULL, author TEXT NOT NULL REFERENCES accounts(actor), created_at TEXT NOT NULL
);
CREATE INDEX revision_record ON revisions(record_id,rev);
CREATE TABLE decisions (
  rev INTEGER PRIMARY KEY REFERENCES revisions(rev), result TEXT NOT NULL CHECK(result IN ('approved','rejected')),
  reviewer TEXT NOT NULL REFERENCES accounts(actor), note TEXT NOT NULL, decided_at TEXT NOT NULL
);
CREATE TABLE current_release (
  record_id TEXT PRIMARY KEY, rev INTEGER NOT NULL REFERENCES revisions(rev)
);
CREATE TABLE uploads (
  digest TEXT PRIMARY KEY, contents BLOB NOT NULL, actor TEXT NOT NULL REFERENCES accounts(actor), uploaded_at TEXT NOT NULL
);
CREATE TABLE audit (
  event INTEGER PRIMARY KEY, timestamp TEXT NOT NULL, actor TEXT NOT NULL, action TEXT NOT NULL,
  subject TEXT NOT NULL, detail TEXT NOT NULL
);
CREATE TABLE sync_runs (
  run INTEGER PRIMARY KEY, source TEXT NOT NULL, checked_at TEXT NOT NULL, ok INTEGER NOT NULL,
  queued INTEGER NOT NULL, message TEXT NOT NULL
);
PRAGMA user_version = 1;
CREATE TABLE corrections (
  digest TEXT PRIMARY KEY, payload TEXT NOT NULL, received_at TEXT NOT NULL, imported_by TEXT NOT NULL REFERENCES accounts(actor),
  disposition TEXT, reviewer TEXT, closed_at TEXT, revision INTEGER REFERENCES revisions(rev)
);
