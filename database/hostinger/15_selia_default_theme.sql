-- Selia default theme catalog row (safe upsert)
-- Requires 14_starter_theme_entitlements.sql columns on themes_catalog

INSERT INTO `themes_catalog` (`id`, `name`, `name_ar`, `category`, `tier`, `price_sar`, `included_in_tiers`, `preview_color`, `is_default`, `is_active`, `created_at`, `updated_at`)
VALUES
('theme-souq-selia-default', 'Selia — Default Theme', 'سيليا — الثيم الافتراضي', 'Default', 'full', 0,
 JSON_ARRAY('starter','pro','premium','custom','free','paid'), '#593342', 1, 1, NOW(), NOW())
ON DUPLICATE KEY UPDATE
  `name` = VALUES(`name`),
  `name_ar` = VALUES(`name_ar`),
  `category` = VALUES(`category`),
  `tier` = VALUES(`tier`),
  `price_sar` = VALUES(`price_sar`),
  `included_in_tiers` = VALUES(`included_in_tiers`),
  `preview_color` = VALUES(`preview_color`),
  `is_active` = 1,
  `updated_at` = NOW();

UPDATE `themes_catalog` SET `is_default` = 0 WHERE `id` <> 'theme-souq-selia-default';
UPDATE `themes_catalog` SET `is_default` = 1 WHERE `id` = 'theme-souq-selia-default';
