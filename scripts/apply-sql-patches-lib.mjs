/**
 * Lilishop 老库增量 SQL 补丁扫描与筛选纯函数工具
 * 供 scripts/apply-sql-patches.mjs 复用，按严格字典序解析 patches/ 与可选 archive/ 中的升级脚本。
 *
 * @author Bulbasaur
 * @since 2026-12-06
 */
import { existsSync, readdirSync } from 'node:fs';
import path from 'node:path';

/**
 * 从补丁文件名提取 YYYY-MM-DD 日期前缀
 * @param {string} filename 补丁文件名
 * @returns {string|null} 日期字符串或 null
 */
export function extractPatchDate(filename) {
  const match = String(filename || '').match(/^(\d{4}-\d{2}-\d{2})-/);
  return match ? match[1] : null;
}

/**
 * 校验日期过滤参数是否符合 YYYY-MM-DD 格式
 * @param {string} dateStr 待校验日期字符串
 * @returns {boolean} 是否合法
 */
export function isValidDateFilter(dateStr) {
  return /^\d{4}-\d{2}-\d{2}$/.test(String(dateStr || ''));
}

/**
 * 扫描并按严格时间/字典序返回待执行的 SQL 补丁列表
 * @param {object} options 扫描选项
 * @param {string} options.mysqlInitDir docker/init/mysql 绝对路径
 * @param {boolean} [options.includeArchive=false] 是否包含 archive/ 中的历史归档补丁
 * @param {string} [options.since=''] 仅包含日期大于等于该值（YYYY-MM-DD）的补丁
 * @returns {Array<{name: string, source: 'patches'|'archive', filePath: string, date: string|null}>} 排序后的补丁清单
 */
export function collectSqlPatches({ mysqlInitDir, includeArchive = false, since = '' }) {
  if (since && !isValidDateFilter(since)) {
    throw new Error(`Invalid --since date format "${since}", expected YYYY-MM-DD`);
  }

  const dirs = [];
  if (includeArchive) {
    dirs.push({ source: 'archive', dir: path.join(mysqlInitDir, 'archive') });
  }
  dirs.push({ source: 'patches', dir: path.join(mysqlInitDir, 'patches') });

  const byName = new Map();
  for (const entry of dirs) {
    if (!existsSync(entry.dir)) continue;
    const files = readdirSync(entry.dir)
      .filter((name) => name.endsWith('.sql'))
      .sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));

    for (const name of files) {
      const date = extractPatchDate(name);
      if (since && (!date || date < since)) continue;
      byName.set(name, {
        name,
        source: entry.source,
        filePath: path.join(entry.dir, name),
        date,
      });
    }
  }

  return Array.from(byName.values()).sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
}

/**
 * 解析命令行参数
 * @param {string[]} argv 命令行参数数组（不含 node 与脚本路径）
 * @returns {object} 归一化后的执行选项
 */
export function parsePatchCliArgs(argv) {
  const opts = {
    dryRun: false,
    includeArchive: false,
    since: '',
    container: 'mysql',
    database: process.env.MYSQL_DATABASE || 'lilishop',
    user: process.env.MYSQL_USER || 'root',
    password: process.env.MYSQL_ROOT_PASSWORD || process.env.MYSQL_PASSWORD || '',
    help: false,
  };

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--dry-run') opts.dryRun = true;
    else if (arg === '--include-archive') opts.includeArchive = true;
    else if (arg === '--help' || arg === '-h') opts.help = true;
    else if (arg === '--since') opts.since = argv[++i] || '';
    else if (arg === '--container') opts.container = argv[++i] || opts.container;
    else if (arg === '--database' || arg === '-d') opts.database = argv[++i] || opts.database;
    else if (arg === '--user' || arg === '-u') opts.user = argv[++i] || opts.user;
    else if (arg === '--password' || arg === '-p') opts.password = argv[++i] ?? '';
    else throw new Error(`Unknown option: ${arg}`);
  }

  if (opts.since && !isValidDateFilter(opts.since)) {
    throw new Error(`Invalid --since date format "${opts.since}", expected YYYY-MM-DD`);
  }
  return opts;
}
