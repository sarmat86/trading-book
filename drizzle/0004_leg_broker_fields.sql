ALTER TABLE `trade_legs` ADD `swap` real;--> statement-breakpoint
ALTER TABLE `trade_legs` ADD `commission` real;--> statement-breakpoint
ALTER TABLE `trade_legs` ADD `stop_loss` real;--> statement-breakpoint
ALTER TABLE `trade_legs` ADD `take_profit` real;--> statement-breakpoint
ALTER TABLE `trade_legs` ADD `broker_position_id` text;--> statement-breakpoint
CREATE UNIQUE INDEX `trade_legs_broker_position_id_unique` ON `trade_legs` (`broker_position_id`);