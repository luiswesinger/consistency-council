CREATE TABLE `system_settings` (
	`id` integer PRIMARY KEY DEFAULT 1 NOT NULL,
	`registration_enabled` integer DEFAULT true NOT NULL,
	`max_accounts` integer,
	`default_locale` text DEFAULT 'de' NOT NULL,
	`default_timezone` text DEFAULT 'Europe/Berlin' NOT NULL,
	`session_ttl_days` integer DEFAULT 30 NOT NULL,
	`announcement_banner` text,
	`updated_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL
);
--> statement-breakpoint
PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE `__new_invites` (
	`id` text PRIMARY KEY NOT NULL,
	`code_hash` text NOT NULL,
	`label` text NOT NULL,
	`allowed_email` text,
	`role` text DEFAULT 'member' NOT NULL,
	`max_uses` integer DEFAULT 1 NOT NULL,
	`uses_count` integer DEFAULT 0 NOT NULL,
	`expires_at` text,
	`revoked_at` text,
	`created_by` text,
	`created_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	FOREIGN KEY (`created_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
INSERT INTO `__new_invites`("id", "code_hash", "label", "allowed_email", "role", "max_uses", "uses_count", "expires_at", "revoked_at", "created_by", "created_at") SELECT "id", "code_hash", "label", "allowed_email", "role", "max_uses", "uses_count", "expires_at", "revoked_at", "created_by", "created_at" FROM `invites`;--> statement-breakpoint
DROP TABLE `invites`;--> statement-breakpoint
ALTER TABLE `__new_invites` RENAME TO `invites`;--> statement-breakpoint
PRAGMA foreign_keys=ON;--> statement-breakpoint
CREATE UNIQUE INDEX `invites_code_hash_unique` ON `invites` (`code_hash`);--> statement-breakpoint
CREATE INDEX `idx_invites_expires_at` ON `invites` (`expires_at`);