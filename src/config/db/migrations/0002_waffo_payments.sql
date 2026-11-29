CREATE TABLE `payment_checkout_slot` (
	`id` text PRIMARY KEY NOT NULL,
	`order_no` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `payment_checkout_slot_order_no_unique` ON `payment_checkout_slot` (`order_no`);--> statement-breakpoint
CREATE TABLE `payment_event` (
	`id` text PRIMARY KEY NOT NULL,
	`provider` text NOT NULL,
	`environment` text NOT NULL,
	`event_id` text NOT NULL,
	`order_no` text NOT NULL,
	`outcome` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `payment_subscription_slot` (
	`user_id` text PRIMARY KEY NOT NULL,
	`order_no` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `payment_subscription_slot_order_no_unique` ON `payment_subscription_slot` (`order_no`);--> statement-breakpoint
ALTER TABLE `order` ADD `payment_environment` text;--> statement-breakpoint
ALTER TABLE `order` ADD `payment_store_id` text;--> statement-breakpoint
ALTER TABLE `order` ADD `payment_business_key` text;--> statement-breakpoint
CREATE UNIQUE INDEX `order_payment_business_key_unique` ON `order` (`payment_business_key`);