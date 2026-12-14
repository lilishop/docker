import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import test from 'node:test';

const mysqlInitDirUrl = new URL('./mysql/', import.meta.url);
const patchesDirUrl = new URL('./mysql/patches/', import.meta.url);
const archiveDirUrl = new URL('./mysql/archive/', import.meta.url);
const cleanupScriptUrl = new URL('../scripts/cleanup_demo_data.sql', import.meta.url);

const patchRunner = readFileSync(new URL('./mysql/999_apply_patches.sh', import.meta.url), 'utf8');
const goodsSchedulePatchUrl = new URL('./mysql/archive/2026-06-10-goods-schedule-fields.sql', import.meta.url);
const bootstrapPatchUrl = new URL('./mysql/archive/2026-06-17-bootstrap-schema-and-local-upload.sql', import.meta.url);
const afterSaleRefundPatchUrl = new URL('./mysql/archive/2026-06-17-after-sale-refund-schema.sql', import.meta.url);
const goodsSearchParamPatchUrl = new URL('./mysql/archive/2026-09-03-goods-search-param.sql', import.meta.url);
const walletLogAlignPatchUrl = new URL('./mysql/archive/2026-09-07-distribution-wallet-log-align.sql', import.meta.url);
const gradeHistoryRatePatchUrl = new URL('./mysql/archive/2026-09-07-distribution-grade-history-rate.sql', import.meta.url);
const orderItemSnUniquePatchUrl = new URL('./mysql/archive/2026-09-07-distribution-order-item-sn-unique.sql', import.meta.url);
const gradeHistoryFlattenPatchUrl = new URL('./mysql/archive/2026-09-09-distribution-grade-history-flatten.sql', import.meta.url);
const goodsSpuSnPatchUrl = new URL('./mysql/archive/2026-10-28-li_goods_spu_sn.sql', import.meta.url);
const webhookPatchUrl = new URL('./mysql/patches/2026-12-05-outbound-webhook.sql', import.meta.url);

function assertNoUnguardedDdlDml(sql, label) {
  const unguarded = sql.split(/\r?\n/).filter((line) =>
    /^\s*(ALTER TABLE|UPDATE|INSERT)\s/i.test(line),
  );
  assert.equal(
    unguarded.length,
    0,
    `${label} must PREPARE ALTER/INSERT/UPDATE so missing base tables are skipped`,
  );
}

test('mysql docker init executes baseline 01_lilishop.sql strictly before 999_apply_patches.sh and keeps cleanup script out of initdb.d', () => {
  const topLevelExecutable = readdirSync(mysqlInitDirUrl)
    .filter((name) => name.endsWith('.sql') || name.endsWith('.sh'))
    .sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));

  assert.deepEqual(topLevelExecutable, ['01_lilishop.sql', '999_apply_patches.sh']);
  assert.equal(existsSync(new URL('./mysql/cleanup_demo_data.sql', import.meta.url)), false);
  assert.doesNotMatch(patchRunner, /\r\n/, '999_apply_patches.sh must use LF line endings for Linux MySQL containers');
  assert.match(patchRunner, /patch_dir="\/docker-entrypoint-initdb\.d\/patches"/);
  assert.match(patchRunner, /for patch_sql in "\$patch_dir"\/\*\.sql/);
  assert.match(patchRunner, /docker_process_sql --database="\$database" < "\$patch_sql"/);
});

test('all post-baseline patches in patches/ are idempotent, free of hardcoded USE, and include outbound webhook schema', () => {
  const patchFiles = readdirSync(patchesDirUrl).filter((name) => name.endsWith('.sql')).sort();
  assert.ok(patchFiles.includes('2026-12-05-outbound-webhook.sql'));

  for (const name of patchFiles) {
    const content = readFileSync(new URL(name, patchesDirUrl), 'utf8');
    assert.doesNotMatch(content, /^\s*USE\s+/im, `${name} must not hardcode USE <database>`);
    const lines = content.split(/\r?\n/);
    for (let i = 0; i < lines.length; i += 1) {
      if (/^\s*ALTER\s+TABLE\b/i.test(lines[i])) {
        const ctx = lines.slice(Math.max(0, i - 8), i + 1).join('\n');
        assert.match(ctx, /IF\s+(NOT\s+)?EXISTS|MODIFY\s/i, `${name}:${i + 1} must guard ALTER TABLE`);
      }
      if (/^\s*INSERT\s+INTO\b/i.test(lines[i]) && !/INSERT\s+IGNORE/i.test(lines[i])) {
        let end = i;
        while (end < lines.length && !lines[end].includes(';')) {
          end += 1;
        }
        const stmt = lines.slice(i, Math.min(lines.length, end + 1)).join('\n');
        assert.match(
          stmt,
          /ON\s+DUPLICATE\s+KEY|NOT\s+EXISTS/i,
          `${name}:${i + 1} must make INSERT idempotent`,
        );
      }
    }
  }

  const webhookSql = readFileSync(webhookPatchUrl, 'utf8');
  assert.match(webhookSql, /CREATE TABLE IF NOT EXISTS `li_webhook_endpoint`/);
  assert.match(webhookSql, /CREATE TABLE IF NOT EXISTS `li_webhook_delivery`/);
  assert.match(webhookSql, /WebhookRetryTaskExecute/);

  const opsMenuSql = readFileSync(new URL('./mysql/patches/2026-12-08-ops-webhook-mq-menus.sql', import.meta.url), 'utf8');
  assert.match(opsMenuSql, /sys\/webhook\/index/);
  assert.match(opsMenuSql, /sys\/message-queue\/index/);
  assert.doesNotMatch(
    opsMenuSql.replace(/^--.*$/gm, ''),
    /li_role_menu/i,
    'ops menu patch must not broaden role grants',
  );
});

test('all consolidated historical archive patches have no hardcoded USE and harden spu_sn column addition', () => {
  const archiveFiles = readdirSync(archiveDirUrl).filter((name) => name.endsWith('.sql')).sort();
  assert.equal(archiveFiles.length, 51, 'archive/ should hold all 51 pre-2026-12-05 incremental SQL patches');

  for (const name of archiveFiles) {
    const content = readFileSync(new URL(name, archiveDirUrl), 'utf8');
    assert.doesNotMatch(content, /^\s*USE\s+/im, `archive/${name} must not hardcode USE <database>`);
  }

  const spuSnSql = readFileSync(goodsSpuSnPatchUrl, 'utf8');
  assert.match(spuSnSql, /FROM information_schema\.COLUMNS/);
  assert.match(spuSnSql, /COLUMN_NAME = 'spu_sn'/);
  assertNoUnguardedDdlDml(spuSnSql, '2026-10-28-li_goods_spu_sn.sql');
});

test('manual cleanup_demo_data.sql lives under scripts/, omits retired xxl_job tables, and guards TRUNCATE by table existence', () => {
  assert.equal(existsSync(cleanupScriptUrl), true);
  const cleanupSql = readFileSync(cleanupScriptUrl, 'utf8');
  assert.doesNotMatch(cleanupSql, /xxl_job_/i);
  assert.match(cleanupSql, /FROM information_schema\.TABLES/);
  assert.match(cleanupSql, /sp_lilishop_truncate_if_exists/);
  assert.doesNotMatch(cleanupSql, /^\s*TRUNCATE\s+TABLE\b/im);
});

test('mysql goods schedule patch alters li_goods only when the table exists and the column does not', () => {
  assert.equal(existsSync(goodsSchedulePatchUrl), true);
  const goodsSchedulePatch = readFileSync(goodsSchedulePatchUrl, 'utf8');

  assert.match(goodsSchedulePatch, /FROM information_schema\.TABLES/);
  assert.match(goodsSchedulePatch, /TABLE_NAME = 'li_goods'/);
  assert.match(goodsSchedulePatch, /AND NOT EXISTS \(/);
  assert.match(goodsSchedulePatch, /COLUMN_NAME = 'scheduled_upper_time'/);
  assert.match(goodsSchedulePatch, /ALTER TABLE `li_goods` ADD COLUMN `scheduled_upper_time`/);
  assertNoUnguardedDdlDml(goodsSchedulePatch, '2026-06-10-goods-schedule-fields.sql');
});

test('mysql bootstrap patch provides category parameter table and local upload setting', () => {
  assert.equal(existsSync(bootstrapPatchUrl), true);
  const bootstrapPatch = readFileSync(bootstrapPatchUrl, 'utf8');

  assert.match(bootstrapPatch, /CREATE TABLE IF NOT EXISTS `li_category_parameter`/);
  assert.match(bootstrapPatch, /INSERT IGNORE INTO `li_category_parameter`/);
  assert.match(bootstrapPatch, /INSERT INTO `li_setting`/);
  assert.match(bootstrapPatch, /ON DUPLICATE KEY UPDATE/);
  assert.match(bootstrapPatch, /"type":"LOCAL"/);
  assert.match(bootstrapPatch, /"localFilePath":"data\/uploads"/);
  assert.match(bootstrapPatch, /"localFileUrlPrefix":"\/files"/);
  assert.match(bootstrapPatch, /TABLE_NAME = 'li_parameters'/);
  assert.match(bootstrapPatch, /TABLE_NAME = 'li_setting'/);
  assertNoUnguardedDdlDml(bootstrapPatch, '2026-06-17-bootstrap-schema-and-local-upload.sql');
});

test('mysql bootstrap patch provides after-sale refund schema used by seller confirm receipt', () => {
  assert.equal(existsSync(afterSaleRefundPatchUrl), true);
  const afterSaleRefundPatch = readFileSync(afterSaleRefundPatchUrl, 'utf8');

  assert.match(afterSaleRefundPatch, /CREATE TABLE IF NOT EXISTS `li_order_gift_card_record`/);
  assert.match(afterSaleRefundPatch, /KEY `idx_li_order_gift_card_order` \(`order_sn`\)/);
  assert.match(afterSaleRefundPatch, /FROM information_schema\.TABLES/);
  assert.match(afterSaleRefundPatch, /AND NOT EXISTS \(/);
  assert.match(afterSaleRefundPatch, /TABLE_NAME = 'li_notice_message' AND COLUMN_NAME = 'scene_code'/);
  assert.match(afterSaleRefundPatch, /ALTER TABLE `li_notice_message` ADD COLUMN `scene_code`/);
  assert.match(afterSaleRefundPatch, /ALTER TABLE `li_wechat_message` ADD COLUMN `scene_code`/);
  assert.match(afterSaleRefundPatch, /ALTER TABLE `li_wechat_mp_message` ADD COLUMN `scene_code`/);
  assert.match(afterSaleRefundPatch, /AFTER_SALE_ROG_PASS/);
  assert.match(afterSaleRefundPatch, /AFTER_SALE_ROG_REFUSE/);
  assert.match(afterSaleRefundPatch, /skip li_notice_message update: table missing/);
  assertNoUnguardedDdlDml(afterSaleRefundPatch, '2026-06-17-after-sale-refund-schema.sql');
});

test('mysql goods search param patch provides inverted index table with sku-aligned goods_id', () => {
  assert.equal(existsSync(goodsSearchParamPatchUrl), true);
  const goodsSearchParamPatch = readFileSync(goodsSearchParamPatchUrl, 'utf8');

  assert.match(goodsSearchParamPatch, /CREATE TABLE IF NOT EXISTS `li_goods_search_param`/);
  assert.match(goodsSearchParamPatch, /UNIQUE KEY `uk_li_goods_search_param_goods_name_value`/);
  assert.match(goodsSearchParamPatch, /KEY `idx_li_goods_search_param_lookup`/);
  assert.match(goodsSearchParamPatch, /`goods_id` varchar\(255\) CHARACTER SET utf8mb3 COLLATE utf8mb3_general_ci/);
  assert.doesNotMatch(goodsSearchParamPatch, /utf8mb4_0900/);
});

test('mysql wallet log align patch renames 9 legacy columns only when old names exist', () => {
  assert.equal(existsSync(walletLogAlignPatchUrl), true);
  const walletLogAlignPatch = readFileSync(walletLogAlignPatchUrl, 'utf8');

  assert.match(walletLogAlignPatch, /FROM information_schema\.COLUMNS/);
  assert.match(walletLogAlignPatch, /TABLE_NAME = 'li_distribution_wallet_log'/);
  assert.match(walletLogAlignPatch, /CHANGE COLUMN `log_type` `biz_type`/);
  assert.match(walletLogAlignPatch, /CHANGE COLUMN `can_rebate_before` `before_can_rebate`/);
  assert.match(walletLogAlignPatch, /CHANGE COLUMN `can_rebate_after` `after_can_rebate`/);
  assert.match(walletLogAlignPatch, /CHANGE COLUMN `commission_frozen_before` `before_commission_frozen`/);
  assert.match(walletLogAlignPatch, /CHANGE COLUMN `commission_frozen_after` `after_commission_frozen`/);
  assert.match(walletLogAlignPatch, /CHANGE COLUMN `withdrawal_frozen_before` `before_withdrawal_frozen`/);
  assert.match(walletLogAlignPatch, /CHANGE COLUMN `withdrawal_frozen_after` `after_withdrawal_frozen`/);
  assert.match(walletLogAlignPatch, /CHANGE COLUMN `withdrawn_total_before` `before_withdrawn_total`/);
  assert.match(walletLogAlignPatch, /CHANGE COLUMN `withdrawn_total_after` `after_withdrawn_total`/);
  assert.match(walletLogAlignPatch, /AND NOT EXISTS \(/);
  assert.match(walletLogAlignPatch, /COLUMN_NAME = 'biz_type'/);
  assert.match(walletLogAlignPatch, /skip li_distribution_wallet_log\.log_type/);
  assert.doesNotMatch(walletLogAlignPatch, /RENAME COLUMN/);
  assertNoUnguardedDdlDml(walletLogAlignPatch, '2026-09-07-distribution-wallet-log-align.sql');
});

test('mysql grade history rate patch widens decimal(10,2) snapshot columns only when they exist', () => {
  assert.equal(existsSync(gradeHistoryRatePatchUrl), true);
  const gradeHistoryRatePatch = readFileSync(gradeHistoryRatePatchUrl, 'utf8');

  assert.match(gradeHistoryRatePatch, /FROM information_schema\.COLUMNS/);
  assert.match(gradeHistoryRatePatch, /TABLE_NAME = 'li_distribution_grade_history'/);
  assert.match(gradeHistoryRatePatch, /COLUMN_NAME = 'goods_commission_rate'/);
  assert.match(gradeHistoryRatePatch, /COLUMN_NAME = 'invite_commission_rate'/);
  assert.match(gradeHistoryRatePatch, /NUMERIC_PRECISION = 10/);
  assert.match(gradeHistoryRatePatch, /NUMERIC_SCALE = 2/);
  assert.match(gradeHistoryRatePatch, /MODIFY COLUMN `goods_commission_rate` DECIMAL\(10, 4\)/);
  assert.match(gradeHistoryRatePatch, /MODIFY COLUMN `invite_commission_rate` DECIMAL\(10, 4\)/);
  assert.match(gradeHistoryRatePatch, /skip li_distribution_grade_history\.goods_commission_rate/);
  assert.match(gradeHistoryRatePatch, /skip li_distribution_grade_history\.invite_commission_rate/);
  assert.doesNotMatch(gradeHistoryRatePatch, /^\s*CREATE TABLE/m);
  assert.doesNotMatch(gradeHistoryRatePatch, /ADD COLUMN/);
  assertNoUnguardedDdlDml(gradeHistoryRatePatch, '2026-09-07-distribution-grade-history-rate.sql');
});

test('mysql distribution order item sn patch adds UNIQUE only when table exists and values are unique', () => {
  assert.equal(existsSync(orderItemSnUniquePatchUrl), true);
  const orderItemSnUniquePatch = readFileSync(orderItemSnUniquePatchUrl, 'utf8');

  assert.match(orderItemSnUniquePatch, /FROM information_schema\.TABLES/);
  assert.match(orderItemSnUniquePatch, /FROM information_schema\.STATISTICS/);
  assert.match(orderItemSnUniquePatch, /TABLE_NAME = 'li_distribution_order'/);
  assert.match(orderItemSnUniquePatch, /GROUP BY order_item_sn HAVING COUNT\(\*\) > 1/);
  assert.match(orderItemSnUniquePatch, /ADD UNIQUE KEY `uk_do_order_item_sn` \(`order_item_sn`\)/);
  assert.match(orderItemSnUniquePatch, /DROP INDEX `idx_do_order_item_sn`/);
  assert.match(orderItemSnUniquePatch, /INDEX_NAME = 'uk_do_order_item_sn'/);
  assert.match(orderItemSnUniquePatch, /INDEX_NAME = 'idx_do_order_item_sn'/);
  assert.match(orderItemSnUniquePatch, /skip li_distribution_order\.uk_do_order_item_sn: duplicate order_item_sn/);
  assert.match(orderItemSnUniquePatch, /skip li_distribution_order\.uk_do_order_item_sn/);
  assert.match(orderItemSnUniquePatch, /skip li_distribution_order\.idx_do_order_item_sn drop/);
  assert.doesNotMatch(orderItemSnUniquePatch, /DELETE FROM/);
  assertNoUnguardedDdlDml(orderItemSnUniquePatch, '2026-09-07-distribution-order-item-sn-unique.sql');
});

test('mysql grade history flatten patch changes and adds columns independently', () => {
  assert.equal(existsSync(gradeHistoryFlattenPatchUrl), true);
  const gradeHistoryFlattenPatch = readFileSync(gradeHistoryFlattenPatchUrl, 'utf8');

  assert.match(gradeHistoryFlattenPatch, /FROM information_schema\.TABLES/);
  assert.match(gradeHistoryFlattenPatch, /FROM information_schema\.COLUMNS/);
  assert.match(gradeHistoryFlattenPatch, /TABLE_NAME = 'li_distribution_grade_history'/);
  assert.match(gradeHistoryFlattenPatch, /TABLE_NAME = 'li_distribution_grade'/);
  assert.match(gradeHistoryFlattenPatch, /SELECT COUNT\(\*\) INTO @dgh_row_count/);
  assert.match(gradeHistoryFlattenPatch, /SELECT after_grade_id FROM li_distribution_grade_history WHERE after_grade_id IS NOT NULL LIMIT 10/);
  assert.match(gradeHistoryFlattenPatch, /INNER JOIN `li_distribution_grade` g ON h\.after_grade_id = g\.id SET h\.after_grade_id = CAST\(g\.grade_sort AS CHAR\)/);
  assert.match(gradeHistoryFlattenPatch, /INNER JOIN `li_distribution_grade` g ON h\.before_grade_id = g\.id SET h\.before_grade_id = CAST\(g\.grade_sort AS CHAR\)/);
  assert.match(gradeHistoryFlattenPatch, /CHANGE COLUMN `after_grade_id` `grade_id`/);
  assert.match(gradeHistoryFlattenPatch, /CHANGE COLUMN `before_grade_id` `previous_grade_id`/);
  assert.match(gradeHistoryFlattenPatch, /CHANGE COLUMN `change_time` `upgrade_time`/);
  assert.match(gradeHistoryFlattenPatch, /变更后等级值（1-5）/);
  assert.match(gradeHistoryFlattenPatch, /变更前等级值（1-5）/);
  assert.match(gradeHistoryFlattenPatch, /自动升级写入，非通用变更时间/);
  assert.match(gradeHistoryFlattenPatch, /ADD COLUMN `grade_name`/);
  assert.match(gradeHistoryFlattenPatch, /ADD COLUMN `goods_commission_rate` DECIMAL\(10, 4\)/);
  assert.match(gradeHistoryFlattenPatch, /ADD COLUMN `invite_commission_rate` DECIMAL\(10, 4\)/);
  assert.match(gradeHistoryFlattenPatch, /COLUMN_NAME = 'after_grade_id'/);
  assert.match(gradeHistoryFlattenPatch, /COLUMN_NAME = 'grade_id'/);
  assert.match(gradeHistoryFlattenPatch, /COLUMN_NAME = 'before_grade_id'/);
  assert.match(gradeHistoryFlattenPatch, /COLUMN_NAME = 'previous_grade_id'/);
  assert.match(gradeHistoryFlattenPatch, /COLUMN_NAME = 'change_time'/);
  assert.match(gradeHistoryFlattenPatch, /COLUMN_NAME = 'upgrade_time'/);
  assert.match(gradeHistoryFlattenPatch, /COLUMN_NAME = 'grade_name'/);
  assert.match(gradeHistoryFlattenPatch, /AND NOT EXISTS \(/);
  assert.match(gradeHistoryFlattenPatch, /skip li_distribution_grade_history\.after_grade_id sample/);
  assert.match(gradeHistoryFlattenPatch, /skip li_distribution_grade_history\.after_grade_id to grade_sort/);
  assert.match(gradeHistoryFlattenPatch, /skip li_distribution_grade_history\.before_grade_id to grade_sort/);
  assert.match(gradeHistoryFlattenPatch, /skip li_distribution_grade_history\.after_grade_id/);
  assert.match(gradeHistoryFlattenPatch, /skip li_distribution_grade_history\.before_grade_id/);
  assert.match(gradeHistoryFlattenPatch, /skip li_distribution_grade_history\.change_time/);
  assert.match(gradeHistoryFlattenPatch, /skip li_distribution_grade_history\.grade_name/);
  assert.match(gradeHistoryFlattenPatch, /skip li_distribution_grade_history\.goods_commission_rate add/);
  assert.match(gradeHistoryFlattenPatch, /skip li_distribution_grade_history\.invite_commission_rate add/);
  assert.doesNotMatch(gradeHistoryFlattenPatch, /DROP COLUMN/);
  assert.doesNotMatch(gradeHistoryFlattenPatch, /DROP TABLE/);
  assert.doesNotMatch(gradeHistoryFlattenPatch, /^\s*CREATE TABLE/m);
  assert.doesNotMatch(gradeHistoryFlattenPatch, /RENAME COLUMN/);
  assertNoUnguardedDdlDml(gradeHistoryFlattenPatch, '2026-09-09-distribution-grade-history-flatten.sql');
});

test('mysql store commission mode patch idempotently adds store detail config and store flow snapshot columns', () => {
  const storeCommissionPatchUrl = new URL('./mysql/patches/2026-12-14-store-commission-mode.sql', import.meta.url);
  assert.equal(existsSync(storeCommissionPatchUrl), true);
  const sql = readFileSync(storeCommissionPatchUrl, 'utf8');

  assert.doesNotMatch(sql, /^\s*USE\s+/im);
  assert.match(sql, /TABLE_NAME = 'li_store_detail'/);
  assert.match(sql, /TABLE_NAME = 'li_store_flow'/);
  assert.match(sql, /COLUMN_NAME = 'commission_mode'/);
  assert.match(sql, /COLUMN_NAME = 'commission_rate'/);
  assert.match(sql, /ALTER TABLE `li_store_detail` ADD COLUMN `commission_mode` VARCHAR\(20\) NOT NULL DEFAULT ''CATEGORY''/);
  assert.match(sql, /ALTER TABLE `li_store_detail` ADD COLUMN `commission_rate` DECIMAL\(10, 2\) NULL DEFAULT NULL/);
  assert.match(sql, /ALTER TABLE `li_store_flow` ADD COLUMN `commission_mode` VARCHAR\(20\) NULL DEFAULT NULL/);
  assert.match(sql, /ALTER TABLE `li_store_flow` ADD COLUMN `commission_rate` DECIMAL\(10, 2\) NULL DEFAULT NULL/);
  assertNoUnguardedDdlDml(sql, '2026-12-14-store-commission-mode.sql');
});
