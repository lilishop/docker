# 贡献指南（Contributing to Lilishop Docker & SQL Baseline）

感谢你关注并参与 **Lilishop 容器编排与数据库基线仓库（`docker`）** 的共建！本仓库负责 Docker Compose 编排、多端本地一键联调工具以及全系统唯一的数据库基线与增量 SQL 升级脚本。

## 1. 开发环境准备

- **Docker 20.10+** 与 **Docker Compose v2+**（`docker compose`）
- **Node.js 18+**（运行联调脚本、补丁工具与仓库内置契约/单元测试）

## 2. 本地校验命令

提交任何 Compose 编排、联调脚本或 SQL 变更前，请先执行以下校验：

```bash
# 1. 运行全部契约测试与脚本单元测试（无需启动容器即可校验）
node --test \
  init/docker-compose.contract.test.mjs \
  init/mysql-patches.contract.test.mjs \
  init/mysql-settings-secrets.contract.test.mjs \
  scripts/dev-env-lib.test.mjs \
  scripts/apply-sql-patches.test.mjs

# 2. 校验 Compose 文件语法（若本机已安装 Docker）
docker compose -f docker-compose.yml config -q
docker compose -f docker-compose-lili-source.yml config -q

# 3. 预览增量补丁执行顺序
node scripts/apply-sql-patches.mjs --dry-run
```

## 3. SQL 增量补丁规范（强制要求）

1. **命名与位置**：
   - 新增数据库变更统一以 `YYYY-MM-DD-<topic>.sql` 命名，放入 `init/mysql/patches/` 目录。
   - 请勿改动 `init/mysql/archive/` 中的历史归档脚本。
2. **严格幂等与环境无关**：
   - 禁止写死数据库名、禁止写 `USE <db>`；
   - 建表使用 `CREATE TABLE IF NOT EXISTS`，加字段/加索引通过 `information_schema` 条件判断动态执行，确保重复执行不报错；
   - 禁止清空业务表、禁止覆盖生产用户已有系统配置，也禁止写入真实云存储/微信/短信密钥或生产密码。
3. **脚本行尾规范**：
   - Shell 脚本（`*.sh`）须保持 LF 行尾（仓库已通过 `.gitattributes` 约束）。

## 4. 提交规范与 PR 流程

1. Fork 本仓库并基于 `master` 切出清晰分支（如 `feat/sql-patch-xxx`、`fix/compose-healthcheck`）。
2. Commit 信息遵循 [Conventional Commits](https://www.conventionalcommits.org/)。
3. 提交 PR 前请自查：
   - [ ] 上述 5 组 `node --test` 契约与单测全部通过
   - [ ] Compose 文件通过 `docker compose config -q` 语法校验（如有修改）
   - [ ] SQL 补丁可安全重复执行，且不含真实凭据与破坏性清理语句
   - [ ] 关联说明对应的 `lilishop` / `lilishop-ui` / `lilishop-uniapp` PR（如有）

## 5. 许可协议与行为准则

- 向本项目提交的所有贡献均默认遵循 [Apache-2.0](./LICENSE) 开源协议。
- 请遵守 [行为准则](./CODE_OF_CONDUCT.md)。
