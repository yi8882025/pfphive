CREATE TABLE `pfp_download` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`image_id` integer NOT NULL,
	`size` text DEFAULT '' NOT NULL,
	`platform` text DEFAULT '' NOT NULL,
	`created_at` integer DEFAULT (cast((julianday('now') - 2440587.5)*86400000 as integer)) NOT NULL
);
--> statement-breakpoint
CREATE INDEX `idx_pfp_download_image` ON `pfp_download` (`image_id`);--> statement-breakpoint
CREATE INDEX `idx_pfp_download_created` ON `pfp_download` (`created_at`);--> statement-breakpoint
CREATE TABLE `pfp_image` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`slug` text NOT NULL,
	`type` text DEFAULT 'pfp' NOT NULL,
	`status` text DEFAULT 'review' NOT NULL,
	`source` text DEFAULT 'ai_internal' NOT NULL,
	`batch` text DEFAULT '' NOT NULL,
	`prompt` text DEFAULT '' NOT NULL,
	`model` text DEFAULT '' NOT NULL,
	`cost_micros` integer DEFAULT 0 NOT NULL,
	`width` integer DEFAULT 0 NOT NULL,
	`height` integer DEFAULT 0 NOT NULL,
	`bytes` integer DEFAULT 0 NOT NULL,
	`main_color` text DEFAULT '' NOT NULL,
	`palette` text DEFAULT '[]' NOT NULL,
	`file_key` text NOT NULL,
	`alt_en` text DEFAULT '' NOT NULL,
	`alt_pt` text DEFAULT '' NOT NULL,
	`alt_de` text DEFAULT '' NOT NULL,
	`set_id` integer,
	`set_role` text DEFAULT '' NOT NULL,
	`downloads` integer DEFAULT 0 NOT NULL,
	`reject_reason` text DEFAULT '' NOT NULL,
	`reviewed_by` text DEFAULT '' NOT NULL,
	`reviewed_at` integer,
	`created_at` integer DEFAULT (cast((julianday('now') - 2440587.5)*86400000 as integer)) NOT NULL,
	`published_at` integer
);
--> statement-breakpoint
CREATE UNIQUE INDEX `pfp_image_slug_unique` ON `pfp_image` (`slug`);--> statement-breakpoint
CREATE INDEX `idx_pfp_image_status_created` ON `pfp_image` (`status`,`created_at`);--> statement-breakpoint
CREATE INDEX `idx_pfp_image_status_downloads` ON `pfp_image` (`status`,`downloads`);--> statement-breakpoint
CREATE INDEX `idx_pfp_image_status_published` ON `pfp_image` (`status`,`published_at`);--> statement-breakpoint
CREATE INDEX `idx_pfp_image_batch` ON `pfp_image` (`batch`);--> statement-breakpoint
CREATE INDEX `idx_pfp_image_set` ON `pfp_image` (`set_id`);--> statement-breakpoint
CREATE TABLE `pfp_image_tag` (
	`image_id` integer NOT NULL,
	`tag_id` integer NOT NULL,
	PRIMARY KEY(`image_id`, `tag_id`)
);
--> statement-breakpoint
CREATE INDEX `idx_pfp_image_tag_tag` ON `pfp_image_tag` (`tag_id`);--> statement-breakpoint
CREATE TABLE `pfp_set` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`slug` text NOT NULL,
	`title` text NOT NULL,
	`kind` text DEFAULT 'profile' NOT NULL,
	`main_color` text DEFAULT '' NOT NULL,
	`created_at` integer DEFAULT (cast((julianday('now') - 2440587.5)*86400000 as integer)) NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `pfp_set_slug_unique` ON `pfp_set` (`slug`);--> statement-breakpoint
CREATE INDEX `idx_pfp_set_kind` ON `pfp_set` (`kind`);--> statement-breakpoint
CREATE TABLE `pfp_tag` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`slug` text NOT NULL,
	`dimension` text NOT NULL,
	`name_en` text NOT NULL,
	`name_pt` text DEFAULT '' NOT NULL,
	`name_de` text DEFAULT '' NOT NULL,
	`keyword` text DEFAULT '' NOT NULL,
	`is_indexable` integer DEFAULT false NOT NULL,
	`count` integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `pfp_tag_slug_unique` ON `pfp_tag` (`slug`);--> statement-breakpoint
CREATE INDEX `idx_pfp_tag_dimension` ON `pfp_tag` (`dimension`);