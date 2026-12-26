-- Souq Point — WhatsApp Usage Protection & Service Control (Store-Isolated)
-- Safe idempotent migration for Hostinger MySQL / MariaDB.

CREATE TABLE IF NOT EXISTS `whatsapp_protection_policies` (
  `store_id` VARCHAR(64) NOT NULL,
  `hourly_link_limit` INT UNSIGNED NOT NULL DEFAULT 30,
  `daily_link_limit` INT UNSIGNED NOT NULL DEFAULT 100,
  `daily_prep_limit` INT UNSIGNED NOT NULL DEFAULT 150,
  `burst_window_minutes` INT UNSIGNED NOT NULL DEFAULT 5,
  `burst_threshold` INT UNSIGNED NOT NULL DEFAULT 15,
  `duplicate_recipient_window_minutes` INT UNSIGNED NOT NULL DEFAULT 30,
  `duplicate_recipient_threshold` INT UNSIGNED NOT NULL DEFAULT 5,
  `auto_suspend_enabled` TINYINT(1) NOT NULL DEFAULT 1,
  `updated_by_user_id` VARCHAR(64) NULL,
  `created_at` TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`store_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT IGNORE INTO `whatsapp_protection_policies` (
  `store_id`, `hourly_link_limit`, `daily_link_limit`, `daily_prep_limit`,
  `burst_window_minutes`, `burst_threshold`,
  `duplicate_recipient_window_minutes`, `duplicate_recipient_threshold`,
  `auto_suspend_enabled`
) VALUES ('*', 30, 100, 150, 5, 15, 30, 5, 1);

CREATE TABLE IF NOT EXISTS `whatsapp_store_service_states` (
  `store_id` VARCHAR(64) NOT NULL,
  `status` VARCHAR(24) NOT NULL DEFAULT 'active',
  `suspended_at` TIMESTAMP NULL,
  `suspension_code` VARCHAR(64) NULL,
  `suspension_reason` TEXT NULL,
  `suspended_by` VARCHAR(64) NULL,
  `usage_snapshot` LONGTEXT NULL,
  `reactivated_at` TIMESTAMP NULL,
  `reactivated_by` VARCHAR(64) NULL,
  `reactivation_note` TEXT NULL,
  `created_at` TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`store_id`),
  INDEX `wa_sss_status_idx` (`status`),
  INDEX `wa_sss_code_idx` (`suspension_code`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `whatsapp_usage_events` (
  `id` VARCHAR(64) NOT NULL,
  `store_id` VARCHAR(64) NOT NULL,
  `event_type` VARCHAR(32) NOT NULL,
  `channel_mode` VARCHAR(32) NOT NULL DEFAULT 'wa_me_direct',
  `recipient_phone` VARCHAR(64) NULL,
  `source_screen` VARCHAR(64) NULL,
  `triggered_warning` TINYINT(1) NOT NULL DEFAULT 0,
  `warning_reason` VARCHAR(191) NULL,
  `actor_user_id` VARCHAR(64) NULL,
  `metadata` LONGTEXT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  INDEX `wa_ue_store_idx` (`store_id`),
  INDEX `wa_ue_store_type_created_idx` (`store_id`, `event_type`, `created_at`),
  INDEX `wa_ue_store_phone_created_idx` (`store_id`, `recipient_phone`, `created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `whatsapp_support_requests` (
  `id` VARCHAR(64) NOT NULL,
  `store_id` VARCHAR(64) NOT NULL,
  `store_name` VARCHAR(191) NOT NULL DEFAULT '',
  `merchant_user_id` VARCHAR(64) NULL,
  `merchant_email` VARCHAR(191) NULL,
  `merchant_note` TEXT NULL,
  `suspension_code` VARCHAR(64) NULL,
  `suspension_reason` TEXT NULL,
  `suspended_at` TIMESTAMP NULL,
  `usage_stats` LONGTEXT NULL,
  `status` VARCHAR(32) NOT NULL DEFAULT 'open',
  `admin_notified_at` TIMESTAMP NULL,
  `resolved_by_admin_id` VARCHAR(64) NULL,
  `resolved_at` TIMESTAMP NULL,
  `admin_resolution_note` TEXT NULL,
  `created_at` TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  INDEX `wa_sr_store_created_idx` (`store_id`, `created_at`),
  INDEX `wa_sr_status_idx` (`status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `whatsapp_protection_audit_logs` (
  `id` VARCHAR(64) NOT NULL,
  `store_id` VARCHAR(64) NULL,
  `action` VARCHAR(64) NOT NULL,
  `actor_type` VARCHAR(24) NOT NULL DEFAULT 'system',
  `actor_id` VARCHAR(64) NULL,
  `actor_email` VARCHAR(191) NULL,
  `reason` TEXT NULL,
  `before_state` LONGTEXT NULL,
  `after_state` LONGTEXT NULL,
  `ip_address` VARCHAR(64) NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  INDEX `wa_pal_store_idx` (`store_id`),
  INDEX `wa_pal_action_idx` (`action`),
  INDEX `wa_pal_created_idx` (`created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
