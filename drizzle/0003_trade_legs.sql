CREATE TABLE `trade_legs` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`trade_id` integer NOT NULL,
	`position` integer DEFAULT 0 NOT NULL,
	`opened_at` text NOT NULL,
	`closed_at` text,
	`entry_price` real NOT NULL,
	`exit_price` real,
	`size` real NOT NULL,
	`profit` real,
	FOREIGN KEY (`trade_id`) REFERENCES `trades`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
-- Every existing trade becomes a trade with one part.
INSERT INTO `trade_legs` (`trade_id`, `position`, `opened_at`, `closed_at`, `entry_price`, `exit_price`, `size`, `profit`)
SELECT `id`, 0, `opened_at`, `closed_at`, `entry_price`, `exit_price`, `size`, `profit` FROM `trades`;
