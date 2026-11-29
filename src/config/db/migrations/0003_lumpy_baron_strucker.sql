CREATE INDEX `idx_credit_type_status_created` ON `credit` (`transaction_type`,`status`,`created_at`);--> statement-breakpoint
CREATE INDEX `idx_order_status_paid` ON `order` (`status`,`paid_at`);--> statement-breakpoint
CREATE INDEX `idx_user_source_created` ON `user` (`utm_source`,`created_at`);--> statement-breakpoint
CREATE INDEX `idx_user_locale_created` ON `user` (`locale`,`created_at`);