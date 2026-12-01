CREATE TABLE IF NOT EXISTS correction_receipts (
  receipt TEXT PRIMARY KEY,
  request_id TEXT UNIQUE NOT NULL,
  digest TEXT NOT NULL REFERENCES corrections(digest)
);
PRAGMA user_version = 2;
