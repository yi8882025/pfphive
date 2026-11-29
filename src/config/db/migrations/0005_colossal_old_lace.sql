CREATE TABLE `user_event` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text,
	`visitor_id` text,
	`kind` text NOT NULL,
	`detail` text DEFAULT '{}' NOT NULL,
	`source` text NOT NULL,
	`created_at` integer DEFAULT (cast((julianday('now') - 2440587.5)*86400000 as integer)) NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `idx_event_user_created` ON `user_event` (`user_id`,`created_at`);--> statement-breakpoint
CREATE INDEX `idx_event_visitor_created` ON `user_event` (`visitor_id`,`created_at`);--> statement-breakpoint
CREATE INDEX `idx_event_kind_created` ON `user_event` (`kind`,`created_at`);