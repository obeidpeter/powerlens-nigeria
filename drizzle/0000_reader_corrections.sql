CREATE TABLE `reader_corrections` (
	`receipt` text PRIMARY KEY NOT NULL,
	`actor` text NOT NULL,
	`request_key` text NOT NULL,
	`payload` text NOT NULL,
	`received_at` text NOT NULL,
	`status` text DEFAULT 'pending' NOT NULL,
	`version` integer DEFAULT 0 NOT NULL,
	`assessment` text,
	`note` text,
	`review_source` text,
	`triaged_at` text
);
--> statement-breakpoint
CREATE UNIQUE INDEX `correction_request` ON `reader_corrections` (`actor`,`request_key`);--> statement-breakpoint
CREATE INDEX `correction_queue` ON `reader_corrections` (`status`,`received_at`);