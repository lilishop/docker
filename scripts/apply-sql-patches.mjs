#!/usr/bin/env node
/**
 * Lilishop 已有 MySQL 数据库一键增量升级脚本
 * 按严格时间/字典序将 docker/init/mysql/patches/（可选含 archive/）中的补丁顺序导入指定 MySQL 容器。
 * 不写死库名，密码通过 MYSQL_PWD 环境变量传递避免暴露在命令行参数中。
 *
 * @author Bulbasaur
 * @since 2026-12-06
 */
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { collectSqlPatches, parsePatchCliArgs } from './apply-sql-patches-lib.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const mysqlInitDir = path.resolve(__dirname, '../init/mysql');

function printHelp() {
  console.log(`用法: node scripts/apply-sql-patches.mjs [选项]

选项:
  --dry-run            仅打印待执行补丁清单，不连接数据库
  --include-archive    同时包含 init/mysql/archive/ 中的历史归档补丁（仅老库升级使用）
  --since YYYY-MM-DD   仅筛选日期 >= 指定日期的补丁
  --container <name>   目标 MySQL Docker 容器名（默认: mysql）
  --database, -d <db>  目标数据库名（默认: $MYSQL_DATABASE 或 lilishop）
  --user, -u <user>    MySQL 用户名（默认: $MYSQL_USER 或 root）
  --password, -p <pwd> MySQL 密码（建议通过环境变量 MYSQL_ROOT_PASSWORD 传入）
  --help, -h           显示帮助信息

示例:
  node scripts/apply-sql-patches.mjs --dry-run
  MYSQL_ROOT_PASSWORD=your_pwd node scripts/apply-sql-patches.mjs --container mysql -d lilishop
  node scripts/apply-sql-patches.mjs --include-archive --since 2026-11-20 --dry-run`);
}

function main() {
  const opts = parsePatchCliArgs(process.argv.slice(2));
  if (opts.help) {
    printHelp();
    return;
  }

  const patches = collectSqlPatches({
    mysqlInitDir,
    includeArchive: opts.includeArchive,
    since: opts.since,
  });

  if (patches.length === 0) {
    console.log('[apply-sql-patches] 未匹配到任何待执行 SQL 补丁。');
    return;
  }

  console.log(`[apply-sql-patches] 匹配到 ${patches.length} 份 SQL 补丁（目标库: ${opts.database}）：`);
  for (const patch of patches) {
    console.log(`  - [${patch.source}] ${patch.name}`);
  }

  if (opts.dryRun) {
    console.log('[apply-sql-patches] --dry-run 模式，未实际执行数据库写入。');
    return;
  }

  if (!opts.password) {
    console.error('[apply-sql-patches] 请通过环境变量 MYSQL_ROOT_PASSWORD（或 --password）提供 MySQL 密码。');
    process.exit(1);
  }

  for (const patch of patches) {
    console.log(`[apply-sql-patches] 正在执行: ${patch.name} ...`);
    const sqlContent = readFileSync(patch.filePath, 'utf8');
    const result = spawnSync(
      'docker',
      [
        'exec',
        '-i',
        '-e',
        `MYSQL_PWD=${opts.password}`,
        opts.container,
        'mysql',
        `--default-character-set=utf8mb4`,
        '-u',
        opts.user,
        opts.database,
      ],
      {
        input: sqlContent,
        stdio: ['pipe', 'inherit', 'inherit'],
      },
    );

    if (result.error) {
      console.error(`[apply-sql-patches] 调用 docker 失败: ${result.error.message}`);
      process.exit(1);
    }
    if (result.status !== 0) {
      console.error(`[apply-sql-patches] 补丁执行失败（exit=${result.status}）: ${patch.name}`);
      process.exit(result.status || 1);
    }
  }

  console.log(`[apply-sql-patches] 全部 ${patches.length} 份补丁执行完成。`);
}

try {
  main();
} catch (error) {
  console.error(`[apply-sql-patches] 错误: ${error.message}`);
  process.exit(1);
}
