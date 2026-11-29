ALTER TABLE `ai_task` ADD `api_cost_actual` integer DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `ai_task` ADD `processing_mode` text DEFAULT 'basic' NOT NULL;--> statement-breakpoint
ALTER TABLE `ai_task` ADD `failure_reason` text;--> statement-breakpoint
CREATE INDEX `idx_ai_task_created_at` ON `ai_task` (`created_at`);