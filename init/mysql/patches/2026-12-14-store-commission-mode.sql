-- 店铺级平台佣金配置与商家流水佣金对账快照增量补丁；作者 Bulbasaur；创建日期 2026-12-14。
-- 1. li_store_detail 新增 commission_mode（默认 CATEGORY，存量店铺平滑保持按商品分类抽佣）与 commission_rate；
-- 2. li_store_flow 新增 commission_mode 与 commission_rate，用于记录下单时的佣金来源与比例快照以便财务对账。
-- 仅在目标表存在且目标列缺失时执行 DDL，可安全重复执行，不覆盖已有配置或历史流水。
-- 注意：DDL 语句在 MySQL 中可能隐式提交，整份脚本无法通过单个事务整体回滚。
SET NAMES utf8mb4;

SET @need_alter := (
  (SELECT COUNT(1) FROM information_schema.TABLES
   WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'li_store_detail')
  AND NOT EXISTS (
    SELECT 1 FROM information_schema.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'li_store_detail' AND COLUMN_NAME = 'commission_mode'));
SET @sql := IF(@need_alter = 1,
  'ALTER TABLE `li_store_detail` ADD COLUMN `commission_mode` VARCHAR(20) NOT NULL DEFAULT ''CATEGORY'' COMMENT ''佣金收取方式：CATEGORY按商品分类，STORE按店铺统一比例''',
  'SELECT ''skip li_store_detail.commission_mode''');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @need_alter := (
  (SELECT COUNT(1) FROM information_schema.TABLES
   WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'li_store_detail')
  AND NOT EXISTS (
    SELECT 1 FROM information_schema.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'li_store_detail' AND COLUMN_NAME = 'commission_rate'));
SET @sql := IF(@need_alter = 1,
  'ALTER TABLE `li_store_detail` ADD COLUMN `commission_rate` DECIMAL(10, 2) NULL DEFAULT NULL COMMENT ''店铺统一佣金比例（百分数，0-100，仅commission_mode=STORE时生效）''',
  'SELECT ''skip li_store_detail.commission_rate''');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @need_alter := (
  (SELECT COUNT(1) FROM information_schema.TABLES
   WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'li_store_flow')
  AND NOT EXISTS (
    SELECT 1 FROM information_schema.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'li_store_flow' AND COLUMN_NAME = 'commission_mode'));
SET @sql := IF(@need_alter = 1,
  'ALTER TABLE `li_store_flow` ADD COLUMN `commission_mode` VARCHAR(20) NULL DEFAULT NULL COMMENT ''下单时佣金来源快照：CATEGORY按商品分类，STORE按店铺统一比例，空表示历史流水或免计佣活动''',
  'SELECT ''skip li_store_flow.commission_mode''');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @need_alter := (
  (SELECT COUNT(1) FROM information_schema.TABLES
   WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'li_store_flow')
  AND NOT EXISTS (
    SELECT 1 FROM information_schema.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'li_store_flow' AND COLUMN_NAME = 'commission_rate'));
SET @sql := IF(@need_alter = 1,
  'ALTER TABLE `li_store_flow` ADD COLUMN `commission_rate` DECIMAL(10, 2) NULL DEFAULT NULL COMMENT ''下单时平台佣金比例快照（百分数，如10.00表示10%）''',
  'SELECT ''skip li_store_flow.commission_rate''');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;
