-- Category custom field definitions (product-parity) — Hostinger MySQL
-- Safe to re-run: CREATE IF NOT EXISTS + optional ALTERs.

CREATE TABLE IF NOT EXISTS `category_field_definitions` (
  `id` VARCHAR(64) NOT NULL,
  `store_id` VARCHAR(64) NOT NULL,
  `category_id` VARCHAR(64) NULL,
  `name_en` VARCHAR(191) NOT NULL,
  `name_ar` VARCHAR(191) NULL,
  `field_type` VARCHAR(64) NOT NULL DEFAULT 'Short Text',
  `description` TEXT NULL,
  `options` JSON NULL,
  `required` TINYINT(1) NOT NULL DEFAULT 0,
  `extra_price` DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  `content_en` TEXT NULL,
  `content_ar` TEXT NULL,
  `conditions` JSON NULL,
  `condition_join` VARCHAR(8) NULL,
  `conditional_rule` VARCHAR(255) NULL,
  `sort` INT UNSIGNED NOT NULL DEFAULT 0,
  `active` TINYINT(1) NOT NULL DEFAULT 1,
  `created_at` TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `category_field_definitions_store_category_idx` (`store_id`, `category_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Extend older tables (ignore errors if column already exists when run manually).
-- ALTER TABLE `category_field_definitions` ADD COLUMN `description` TEXT NULL;
-- ALTER TABLE `category_field_definitions` ADD COLUMN `required` TINYINT(1) NOT NULL DEFAULT 0;
-- ALTER TABLE `category_field_definitions` ADD COLUMN `extra_price` DECIMAL(12,2) NOT NULL DEFAULT 0.00;
-- ALTER TABLE `category_field_definitions` ADD COLUMN `content_en` TEXT NULL;
-- ALTER TABLE `category_field_definitions` ADD COLUMN `content_ar` TEXT NULL;
-- ALTER TABLE `category_field_definitions` ADD COLUMN `conditions` JSON NULL;
-- ALTER TABLE `category_field_definitions` ADD COLUMN `condition_join` VARCHAR(8) NULL;
-- ALTER TABLE `category_field_definitions` ADD COLUMN `conditional_rule` VARCHAR(255) NULL;
