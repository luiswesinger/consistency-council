ALTER TABLE `system_settings` ADD `default_user_invite_quota` integer DEFAULT 2 NOT NULL;--> statement-breakpoint
ALTER TABLE `users` ADD `invite_quota` integer DEFAULT 2 NOT NULL;--> statement-breakpoint
ALTER TABLE `users` ADD `invite_quota_requested_at` text;--> statement-breakpoint
CREATE INDEX `idx_invites_created_by` ON `invites` (`created_by`);--> statement-breakpoint
UPDATE `daily_logs` SET `note` = '' WHERE `is_auto_missed` = 1 AND `note` = 'auto-missed';