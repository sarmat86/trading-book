CREATE TABLE `brokers` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`name` text NOT NULL,
	`notes` text,
	`archived` integer DEFAULT false NOT NULL,
	`created_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `brokers_name_unique` ON `brokers` (`name`);--> statement-breakpoint
ALTER TABLE `trades` ADD `broker_id` integer REFERENCES brokers(id) ON DELETE set null;--> statement-breakpoint
ALTER TABLE `trade_legs` DROP COLUMN `swap`;--> statement-breakpoint
ALTER TABLE `trade_legs` DROP COLUMN `commission`;--> statement-breakpoint
ALTER TABLE `trade_legs` DROP COLUMN `stop_loss`;--> statement-breakpoint
ALTER TABLE `trade_legs` DROP COLUMN `take_profit`;