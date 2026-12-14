/**
 * 增量 SQL 补丁扫描与 CLI 参数解析单元测试
 *
 * @author Bulbasaur
 * @since 2026-12-06
 */
import assert from 'node:assert/strict';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  collectSqlPatches,
  extractPatchDate,
  isValidDateFilter,
  parsePatchCliArgs,
} from './apply-sql-patches-lib.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const mysqlInitDir = path.resolve(__dirname, '../init/mysql');

test('extractPatchDate and isValidDateFilter validate YYYY-MM-DD prefixes', () => {
  assert.equal(extractPatchDate('2026-12-05-outbound-webhook.sql'), '2026-12-05');
  assert.equal(extractPatchDate('01_lilishop.sql'), null);
  assert.equal(isValidDateFilter('2026-12-05'), true);
  assert.equal(isValidDateFilter('2026/12/05'), false);
  assert.equal(isValidDateFilter('latest'), false);
});

test('collectSqlPatches returns only post-baseline patches by default', () => {
  const patches = collectSqlPatches({ mysqlInitDir });
  assert.ok(patches.length >= 1);
  assert.ok(patches.every((item) => item.source === 'patches'));
  assert.ok(patches.some((item) => item.name === '2026-12-05-outbound-webhook.sql'));
});

test('collectSqlPatches merges archive and patches in chronological order when includeArchive is enabled', () => {
  const all = collectSqlPatches({ mysqlInitDir, includeArchive: true });
  assert.ok(all.length >= 53);
  assert.equal(all[0].name, '2026-06-10-goods-schedule-fields.sql');
  assert.equal(all[all.length - 1].source, 'patches');
  assert.ok(all.some((item) => item.name === '2026-12-05-outbound-webhook.sql'));
  assert.ok(all.some((item) => item.name === '2026-12-08-ops-webhook-mq-menus.sql'));

  const filtered = collectSqlPatches({
    mysqlInitDir,
    includeArchive: true,
    since: '2026-12-03',
  });
  assert.deepEqual(
    filtered.map((item) => item.name).slice(0, 4),
    [
      '2026-12-03-li_menu-finance-receipt.sql',
      '2026-12-03-li_receipt-baiwang-invoice.sql',
      '2026-12-05-outbound-webhook.sql',
      '2026-12-08-ops-webhook-mq-menus.sql',
    ],
  );
});

test('parsePatchCliArgs parses flags and rejects invalid date or unknown options', () => {
  const opts = parsePatchCliArgs([
    '--dry-run',
    '--include-archive',
    '--since',
    '2026-11-24',
    '--container',
    'lilishop-mysql',
    '-d',
    'shop_prod',
  ]);
  assert.equal(opts.dryRun, true);
  assert.equal(opts.includeArchive, true);
  assert.equal(opts.since, '2026-11-24');
  assert.equal(opts.container, 'lilishop-mysql');
  assert.equal(opts.database, 'shop_prod');

  assert.throws(() => parsePatchCliArgs(['--since', '20261124']), /Invalid --since/);
  assert.throws(() => parsePatchCliArgs(['--bogus']), /Unknown option/);
});
