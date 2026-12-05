# 历史增量 SQL 归档（2026-06-10 ～ 2026-12-03）

本目录收录自 `2026-06-10` 至 `2026-12-03` 期间由后端仓库 `lilishop/DB/update-sql/` 与本仓库旧版 `patches/` 合并而来的全部 **51 份**历史升级脚本。

- **全新安装无需执行本目录**：同级基线脚本 `../01_lilishop.sql` 导出于 `2026-12-05`，已完整包含上述结构；首次 `docker compose up` 时 MySQL 容器仅自动执行 `01_lilishop.sql` 与 `../patches/` 下的基线后补丁，不会自动执行 `archive/`。
- **老版本数据库升级**：仅当你的业务库创建于 `2026-12-05` 之前时，请先备份数据库，再按版本号或日期区间使用 `docker/scripts/apply-sql-patches.mjs` 预览并顺序执行所需补丁：

```bash
# 预览指定日期之后的归档 + 最新补丁
node scripts/apply-sql-patches.mjs --include-archive --since 2026-11-20 --dry-run
```

> 特别提醒：若升级跨过 `2026-11-24-lottery-upgrade.sql`，执行前请务必先停止旧版 API 及定时任务并完整备份数据库，确认金额迁移无冲突后再切换新版本服务。
