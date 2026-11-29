ALTER TABLE `order` ADD `refunded_at` integer;--> statement-breakpoint
ALTER TABLE `order` ADD `refund_id` text;--> statement-breakpoint
ALTER TABLE `order` ADD `refund_amount` integer;--> statement-breakpoint
ALTER TABLE `order` ADD `refund_credits` integer;--> statement-breakpoint
ALTER TABLE `order` ADD `refund_error` text;