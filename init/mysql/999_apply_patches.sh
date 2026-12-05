#!/usr/bin/env bash
set -euo pipefail

# compose 将 docker/init/mysql 挂载到 /docker-entrypoint-initdb.d。
# MySQL entrypoint 按字典序执行顶层文件：
#   1) 01_lilishop.sql（基线库，已包含截至 2026-12-03 的历史结构与初始数据）
#   2) 999_apply_patches.sh（本脚本，按字典序应用 patches/ 中基线之后的幂等增量补丁）
# 注意：archive/ 子目录仅用于 2026-12-05 之前老库手动升级，不会被本脚本或 entrypoint 自动执行。

patch_dir="/docker-entrypoint-initdb.d/patches"
database="${MYSQL_DATABASE:-lilishop}"

if [ ! -d "$patch_dir" ]; then
  exit 0
fi

export LC_ALL=C

for patch_sql in "$patch_dir"/*.sql; do
  [ -f "$patch_sql" ] || continue
  echo "[mysql-init] applying patch: $(basename "$patch_sql")"
  docker_process_sql --database="$database" < "$patch_sql"
done
