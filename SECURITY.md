# 安全策略（Security Policy）

## 支持的版本

当前安全修复与数据库安全补丁持续合入以下主干分支：

| 分支 / 版本 | 是否提供安全修复 |
| :--- | :---: |
| `master`（Docker Compose v2 / MySQL 8 / Redis 7） | ✅ 支持 |
| 历史归档配置 | ❌ 不再维护 |

## 报告安全漏洞

**请勿通过公开的 GitHub / Gitee Issue、Pull Request 或公开交流群披露未修复的安全漏洞。**

如发现容器镜像配置风险、默认凭据泄露、初始化 SQL 安全隐患或联调脚本安全问题，请通过以下私密渠道反馈：

1. **GitHub 私有漏洞报告（推荐）**：在对应仓库页面进入 `Security -> Advisories -> Report a vulnerability` 提交私密报告。
2. **官方支持渠道**：通过 [官方网站](https://pickmall.cn) 或 [官方在线客服](https://work.weixin.qq.com/kfid/kfc4d8dc24a73c15f44) 注明「安全漏洞私密上报」联系维护团队。

请尽量提供受影响的文件路径（如 `docker-compose*.yml`、`init/mysql/**`、`scripts/**`）、复现步骤与影响范围。

## 容器化与数据库部署安全基线

1. **必须覆盖 `.env` 默认值**：复制 `.env.example` 为 `.env` 后，务必替换默认 `MYSQL_ROOT_PASSWORD`、`REDIS_PASSWORD`，并设置 `SPRING_PROFILES_ACTIVE=prod` 与 32 字节以上随机 `LILI_JWT_SECRET`；切勿将真实 `.env` 提交到版本库。
2. **最小化公网暴露面**：生产环境不应将 MySQL（`3306`）和 Redis（`6379`）直接映射至公网，仅通过内网 Docker Network 供后端容器访问，由前端或网关层统一终结 HTTPS/TLS。
3. **严禁向 SQL 脚本写入真实密钥**：`init/mysql/01_lilishop.sql` 与 `init/mysql/patches/*.sql` 必须保持脱敏（默认 `OSS_SETTING=LOCAL`，且由仓库 CI 契约测试持续校验）。
4. **生产清理演示数据**：正式上线前请在备份后按需执行 `scripts/cleanup_demo_data.sql` 并修改默认管理员密码。
