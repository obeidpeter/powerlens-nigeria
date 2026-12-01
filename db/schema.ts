import { index, integer, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core';

export const corrections = sqliteTable('reader_corrections', {
  receipt: text('receipt').primaryKey(),
  actor: text('actor').notNull(),
  requestKey: text('request_key').notNull(),
  payload: text('payload').notNull(),
  receivedAt: text('received_at').notNull(),
  status: text('status').notNull().default('pending'),
  version: integer('version').notNull().default(0),
  assessment: text('assessment'),
  note: text('note'),
  reviewSource: text('review_source'),
  triagedAt: text('triaged_at'),
  closedAt: text('closed_at'),
  closedBy: text('closed_by'),
  decision: text('decision'),
  publicNote: text('public_note'),
  publishedPage: text('published_page'),
}, (row) => [
  uniqueIndex('correction_request').on(row.actor,row.requestKey),
  index('correction_queue').on(row.status,row.receivedAt),
]);
