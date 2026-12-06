## 变更摘要

<!-- 简述本次 PR 的编排、脚本或 SQL 变更内容及背景 -->

## 变更类型

- [ ] 数据库增量补丁 SQL（`init/mysql/patches/`）
- [ ] Docker Compose 编排或镜像配置
- [ ] 本地联调 / 运维脚本（`scripts/`）
- [ ] 文档 / CI 流程更新

## 关联 Issue 与跨仓库依赖

- 关联 Issue：`#`
- 关联 `lilishop` / `lilishop-ui` / `lilishop-uniapp` PR（如有）：

## 验证与自查清单

- [ ] 已运行全部 5 组 `node --test` 契约测试与脚本单元测试并通过
- [ ] 若修改了 Compose 文件，已通过 `docker compose config -q` 校验
- [ ] 若新增 SQL 补丁：命名为 `YYYY-MM-DD-<topic>.sql`，无 `USE` / 写死库名，严格幂等且不含真实密钥
- [ ] Shell 脚本（`*.sh`）保持 LF 行尾，未提交本地 `.env` 或临时数据卷
