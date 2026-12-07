# Changelog

本文件记录 `docker`（部署编排、初始化与增量升级 SQL 及本地一键联调脚本仓库）的重要版本变更，遵循 [Keep a Changelog](https://keepachangelog.com/zh-CN/1.1.0/) 与 [语义化版本 2.0.0](https://semver.org/lang/zh-CN/) 规范。

## 四仓配套版本矩阵

| 发布版本 | `lilishop` | `lilishop-ui` | `lilishop-uniapp` | `docker` |
| :--- | :---: | :---: | :---: | :---: |
| **`v5.1.0`**（2026-12-07） | `5.1.0` | `5.1.0` | `5.1.0`（`versionCode: 510`） | `5.1.0` |

---

## [5.1.0] - 2026-12-07

> 本次版本为四仓对齐里程碑版本（自 `v5.0.5` 以来累计 19+ 项数据库收口、容器编排、安全基线与联调工具升级）。

### Added
- 新增仓库版本文件 `VERSION`（`5.1.0`），与后端、Web 前端、移动端统一发版节奏。
- 新增 `scripts/apply-sql-patches.mjs` 老库增量幂等升级执行脚本，并补齐 GitHub Actions CI 契约测试与脚本单测（38/38 通过）。
- 新增本地联调前置体检命令 `node scripts/dev-env.mjs check`（校验 JDK 21、Maven、Node、pnpm 与 Docker 状态）。
- 新增抽奖活动、客服图片上传、支付成功页设置、验证源、缺货到货登记、售后投诉快照、抽奖结算及 Outbound Webhook 表结构 SQL。
- 补齐中英文 README 容器部署拓扑图与标准 Apache-2.0 开源治理套件（`NOTICE`、`CONTRIBUTING.md`、`SECURITY.md`、`CODE_OF_CONDUCT.md`、Issue/PR 模板与 Dependabot）。

### Security
- 清理基线初始化 SQL 中的历史云存储与微信敏感凭证，默认切换为 `LOCAL` 本地存储模式并补充防泄露契约测试。
- 同步基线 `SECURITY_SETTING` 为 2 小时 AccessToken 与 7 天 RefreshToken 安全默认值。

### Changed & Fixed
- **数据库脚本单一真相源**：统一收口所有基线建库（`init/mysql/01_lilishop.sql`）与增量补丁（`init/mysql/patches/`），修复 `/docker-entrypoint-initdb.d` 执行顺序缺陷；将 `cleanup_demo_data.sql` 移出自动初始化目录至 `scripts/` 并移除已退役表。
- **精简与升级 Docker Compose**：清理已退役的 Elasticsearch / RocketMQ / Logstash 残留配置，为 `docker-compose.yml` 补齐健康检查与 `REDIS_DATA_DIR` 兼容，重写全栈源码编排 `docker-compose-lili-source.yml`（共享上传卷 + 前端运行时配置注入）。
- **修通本地一键联调脚本**：`scripts/dev-env.mjs` 改为动态匹配最新后端可执行 JAR（不再写死旧版本号）、自动探测 `lilishop-uniapp` 的纯 CLI `dev:h5` 脚本、修正 `imWsUrl` 默认端口为 `8885`、接入 `lilishop-ui` pnpm 9 Workspaces 并同步输出 `VITE_*` 环境变量。
