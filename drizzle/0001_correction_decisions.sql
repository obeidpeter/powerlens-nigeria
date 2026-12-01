ALTER TABLE `reader_corrections` ADD COLUMN `closed_at` text;
--> statement-breakpoint
ALTER TABLE `reader_corrections` ADD COLUMN `closed_by` text;
--> statement-breakpoint
ALTER TABLE `reader_corrections` ADD COLUMN `decision` text;
--> statement-breakpoint
ALTER TABLE `reader_corrections` ADD COLUMN `public_note` text;
--> statement-breakpoint
ALTER TABLE `reader_corrections` ADD COLUMN `published_page` text;
