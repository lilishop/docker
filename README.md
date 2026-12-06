<div align="center">
  <img src="https://lilishop-oss.oss-cn-beijing.aliyuncs.com/4c864e133c2944efad1f7282ac8a3b9e.png" width="80" alt="Lilishop Logo" />
  <h1>Lilishop(PickMall) 开源商城系统 - 容器化运维与部署 (Docker)</h1>

  <p>
    <a href="https://github.com/lilishop/docker"><img src="https://img.shields.io/github/stars/lilishop/docker.svg?style=social&logo=github" alt="GitHub Stars" /></a>
    <a href="https://gitee.com/beijing_hongye_huicheng/docker"><img src="https://gitee.com/beijing_hongye_huicheng/docker/badge/star.svg?theme=dark" alt="Gitee Stars" /></a>
    <a href="./LICENSE"><img src="https://img.shields.io/badge/license-Apache--2.0-blue.svg" alt="License" /></a>
    <a href="https://www.docker.com/"><img src="https://img.shields.io/badge/Docker-20.10+-blue.svg" alt="Docker" /></a>
    <a href="https://docs.docker.com/compose/"><img src="https://img.shields.io/badge/Docker%20Compose-2.x-brightgreen.svg" alt="Docker Compose" /></a>
  </p>

  <p>
    <a href="https://pickmall.cn">🏠 官方网站</a> ·
    <a href="https://bdwx2tfwwt.feishu.cn/wiki/space/7675179368632617952?ccm_open_type=lark_wiki_spaceLink&open_tab_from=wiki_home">📖 产品文档</a> ·
    <a href="#2-在线演示">💻 在线演示</a> ·
    <a href="#8-社区与支持">💬 微信交流群</a>
  </p>

  <p>
    <b>简体中文</b> | <a href="./README.en.md">English</a>
  </p>
</div>

> ⭐ **如果觉得项目不错，请点击右上角 `Star` 收藏支持！您的 Star 是我们持续开源迭代的最大动力！**

**LILISHOP** 是基于 Spring Boot / Vue 3 / uni-app 开发的开源商城系统，支持 B2B2C 多商户商城、微信小程序商城、H5 商城、APP 商城、直播电商、分销返佣、秒杀活动。

### ✨ 为什么选择 Lilishop
- 🟢 **真 Apache-2.0 协议**：支持免费商用与私有化闭源二开，无版权后顾之忧。
- 🚀 **开箱即用容器化**：提供轻量精简的 Docker Compose 中间件编排与多端本地一键联调工具，大幅降低环境搭建与前后端联调门槛。
- 🧩 **全端生产级完整闭环**：覆盖平台运营端、商家店铺端、PC 商城端、移动 H5、微信小程序、APP 与 IM 在线客服端的整套环境编排与数据库初始化。

---

## 1. 项目简介

**Lilishop** 是一款功能完善的 B2B2C 多商户商城系统，采用前后端分离架构，全端代码开源。  
后端基于 **Spring Boot 4**（Java 21）构建，具备高内聚、低耦合的特性，支持分布式与集群扩展；前端覆盖 PC、管理后台、H5、小程序和 APP，基于 **Vue 3** 和 **uni-app** 开发。

本仓库（`docker`）为 **容器化部署编排、环境配置与数据库初始化主仓库**，提供以下能力：
1. **标准 Docker Compose 中间件编排**：一键编排 MySQL 8.x、Redis 7.x 等核心中间件服务。
2. **本地全环境一键联调工具**：多端本地开发启动脚本（`start-dev`），打通前端多工程、后端 API 与中间件的联调网络。
3. **数据库基线与安全补丁机制**：内置完整的系统初始化 SQL 脚本及双向幂等安全的增量补丁更新机制。
4. **反向代理与网关配置**：提供配套的 Nginx 配置文件，方便快速配置静态资源路由与多端 API 反向代理。

- **官方网站**: <https://pickmall.cn>
- **官方文档**: [产品文档](https://bdwx2tfwwt.feishu.cn/wiki/space/7675179368632617952?ccm_open_type=lark_wiki_spaceLink&open_tab_from=wiki_home)
- **Gitee 仓库**: <https://gitee.com/beijing_hongye_huicheng/docker>
- **GitHub 主仓库**: <https://github.com/lilishop/lilishop>

---

## 2. 在线演示

> **注意**: 演示站手机验证码统一为 `111111`。演示环境部署于 `master` 分支。

| 演示站点 | 访问地址 | 演示账号 |
| :--- | :--- | :--- |
| **平台运营管理端 (`manager`)** | <https://admin-b2b2c.pickmall.cn> | 账号：`admin` / 密码：`123456` |
| **商家店铺管理端 (`seller`)** | <https://store-b2b2c.pickmall.cn> | 账号：`13011111111` / 密码：`111111` |
| **商城 PC 买家端 (`buyer`)** | <https://pc-b2b2c.pickmall.cn> | 可使用手机号验证码 `111111` 登录 |
| **移动端 H5 (`uni-app`)** | <https://m-b2b2c.pickmall.cn> | 可使用手机号验证码 `111111` 登录 |

| 微信小程序 | 移动端 H5（[点击直接访问](https://m-b2b2c.pickmall.cn)） |
| :---: | :---: |
| <img src="https://static.pickmall.cn/images/h5-qrcode.png" width="180" alt="微信小程序体验码" /> | <img src="https://lilishop-wechat.oss-cn-beijing.aliyuncs.com/h5-qrcode.png" width="180" alt="移动端 H5 体验二维码" /> |
| 微信扫码体验小程序 | 手机扫码或访问 <https://m-b2b2c.pickmall.cn> |

---

## 3. 部署架构与核心特性

### 核心特性
- **轻量解耦的生产级编排**：聚焦核心中间件，保持架构精简高内聚，数据卷持久化挂载安全可靠。
- **全链路本地联调**：面向多仓库源码协同开发者，通过统一的脚本自动检测端口冲突、生成本地开发覆盖配置，一键拉起或停止所有工程。
- **高兼容与安全补丁体系**：数据库升级补丁支持 `CREATE TABLE IF NOT EXISTS` 与动态判断，无论容器自动初始化还是手动执行，均具备严格幂等性。
- **微服务与独立部署就绪**：支持中间件、后端 API（`buyer-api`、`manager-api`、`im-api`）与各端前端解耦分发部署。

### 核心中间件与组件清单
| 组件 / 服务 | 镜像 / 版本 | 默认端口 | 职责说明 |
| :--- | :--- | :--- | :--- |
| **MySQL** | `mysql:8.0.30` | `3306` | 电商核心业务关系型数据库，配置字符集与连接调优 |
| **Redis** | `redis:7.0.4` | `6379` | 分布式缓存、Session 状态、分布式锁、Redisson 延时任务与 Stream 消息队列 |
| **Nginx** | `nginx:1.27-alpine` | `80` / `443` | 静态前端资源分发与多端 API / MinIO 反向代理 |

### 容器部署拓扑

```mermaid
flowchart LR
  User["浏览器 / 移动端"] --> BuyerWeb["buyer :10000"] & SellerWeb["seller :10002"] & AdminWeb["manager :10003"] & ImWeb["im :8000"]
  BuyerWeb & User --> BuyerApi["buyer-api :8888"]
  SellerWeb & AdminWeb --> ManagerApi["manager-api :8887"]
  ImWeb & User --> ImApi["im-api :8885"]
  BuyerApi & ManagerApi & ImApi --> Uploads[("共享卷 lilishop_uploads")]
  BuyerApi & ManagerApi & ImApi --> MySQL[("MySQL 8.0 :3306")] & Redis[("Redis 7.0 :6379")]
```

---

## 4. 快速开始与使用指南

### 4.1 环境准备

- **方式一（仅使用 Docker Compose 启动中间件）**：
  - **Docker 20.10+** 及 **Docker Compose v2+**（命令为 `docker compose`，不建议使用已废弃的 `docker-compose` v1）。
- **方式二（本地全环境源码一键联调 `start-dev`）**：除上述 Docker 环境外，还需准备：
  - **JDK 21**：后端 `lilishop` 基于 Spring Boot 4 / Java 21，需确保 `JAVA_HOME` 与 `PATH` 指向 JDK 21。
  - **Apache Maven 3.8+**（推荐 **3.9+**）：用于编译打包后端多模块 JAR，且 `mvn -v` 绑定的 Java 须为 21（若已自行提前打包，可传 `--skip-build` 跳过）。
  - **Node.js 18+**（推荐 20/22 LTS）与 **pnpm 9+**（推荐 `pnpm@9.11.0`，因 `lilishop-ui` 使用 pnpm Workspaces 共享 `@lilishop/shared`）。
- 首次启动前建议先执行一次前置体检脚本，集中核对工具链版本、仓库目录与端口状态：
  ```bash
  node docker/scripts/dev-env.mjs check
  # 若使用外部 MySQL/Redis（无需本机 Docker），可加 --skip-docker：
  node docker/scripts/dev-env.mjs check --skip-docker
  ```

---

### 4.2 方式一：Docker Compose 编排部署（中间件 / 全栈源码一键构建）

1. **仅拉起基础中间件（MySQL 8.0 + Redis 7.0）**：

```bash
cd docker
# 可选：复制 .env.example 为 .env 自定义密码、端口或数据卷路径
docker compose up -d
```

- **MySQL 8.0**：数据持久化挂载保存在宿主机的 `../volumes/data/mysqldata` 目录下（可通过 `MYSQL_DATA_DIR` 覆盖）。
- **Redis 7.0**：数据持久化默认保存在宿主机的 `../volumes/data/redisdata` 目录下（存量老实例若曾挂载旧目录 `../volumes/data/redsidata`，请在 `.env` 中设置 `REDIS_DATA_DIR=../volumes/data/redsidata` 延续数据）。

2. **全栈源码一键容器化启动（MySQL + Redis + 3 端后端 + 4 端 Web 前端）**：

当同一父目录下已克隆 `docker`、`lilishop`、`lilishop-ui` 时，可直接基于最新多阶段 Dockerfile 一键构建并拉起全栈服务（后端三服务自动共享 `lilishop_uploads` 本地上传卷）：

```bash
cd docker
docker compose -f docker-compose-lili-source.yml up -d --build
```

> 正式生产环境请复制 `.env.example` 为 `.env`，将 `SPRING_PROFILES_ACTIVE=prod` 并配置 32 字节以上的 `LILI_JWT_SECRET` 与强数据库/Redis 密码。

---

### 4.3 方式二：本地全环境一键联调（面向源码二次开发）

当同时在同一父目录下克隆了 `lilishop`、`lilishop-ui`、`lilishop-uniapp` 和 `docker` 四个核心仓库时，可使用一键脚本启动完整多端联调环境：

- **macOS / Linux**:
  ```bash
  ./docker/start-dev.sh
  ```
- **Windows**:
  ```bat
  docker\start-dev.cmd
  ```

#### 默认端口映射
| 服务模块 | 访问端口 | 对应仓库 / 职责 |
| :--- | :--- | :--- |
| **买家 PC 端** | `http://127.0.0.1:10000` | `lilishop-ui/buyer` |
| **移动端 H5** | `http://127.0.0.1:10001` | `lilishop-uniapp` |
| **商家店铺管理端** | `http://127.0.0.1:10002` | `lilishop-ui/seller` |
| **平台运营管理端** | `http://127.0.0.1:10003` | `lilishop-ui/manager` |
| **IM 客服端** | `http://127.0.0.1:8000` | `lilishop-ui/im` |

#### 常用联调控制命令
```bash
# 启动前执行前置环境体检（校验 JDK 21 / Maven / Node / pnpm / Docker 版本、仓库与端口）
node docker/scripts/dev-env.mjs check

# 查看当前所有开发进程状态
node docker/scripts/dev-env.mjs status

# 停止所有正在运行的联调服务
node docker/scripts/dev-env.mjs stop

# 重新配置并启动服务
node docker/scripts/dev-env.mjs start --reconfigure

# 使用外部中间件或已提前打包 JAR 时按需跳过对应阶段
node docker/scripts/dev-env.mjs start --skip-docker --skip-build

# 显式跳过或强制拉起可选服务 uniapp-h5
node docker/scripts/dev-env.mjs start --skip-uniapp
node docker/scripts/dev-env.mjs start --with-uniapp
```

---

### 4.4 数据库初始化、单源 SQL 与增量升级机制

所有建库与版本升级 SQL 统一收口维护在本仓库（`lilishop` 后端仓库保持纯 Java 工程，不再重复维护 SQL）：

- **基线 SQL 脚本**：`docker/init/mysql/01_lilishop.sql` 为截至 `2026-12-05` 的完整基线表结构与脱敏种子数据（默认本地存储 `LOCAL`，不含云存储/微信密钥）。
- **基线后增量补丁**：`docker/init/mysql/patches/` 存放 `01_lilishop.sql` 之后的幂等增量补丁（如 `2026-12-05-outbound-webhook.sql`）。
- **历史升级归档**：`docker/init/mysql/archive/` 归档 `2026-06-10`～`2026-12-03` 的 51 份历史增量 SQL，仅用于早于 `2026-12-05` 的存量老库升级；全新安装无需执行。
- **自动初始化顺序**：
  - Docker Compose 将 `./init/mysql` 映射至 MySQL 容器的 `/docker-entrypoint-initdb.d`；
  - 容器首次启动严格按字典序先执行 `01_lilishop.sql`，再执行 `999_apply_patches.sh` 自动应用 `patches/*.sql`；
  - 演示数据清理脚本已独立放在 `docker/scripts/cleanup_demo_data.sql`，不会在首次建库时误触发。
- **老库一键升级**：

```bash
# 预览待执行的基线后增量补丁
node scripts/apply-sql-patches.mjs --dry-run

# 对运行中的 mysql 容器按顺序应用补丁（通过环境变量传密）
MYSQL_ROOT_PASSWORD=lilishop node scripts/apply-sql-patches.mjs --container mysql -d lilishop

# 若需升级更早期的老库，可带上 --include-archive 与 --since 日期过滤
node scripts/apply-sql-patches.mjs --include-archive --since 2026-11-20 --dry-run
```

---

## 5. 目录结构

```text
docker
├── config/                   # 【中间件配置文件】
│   └── my.cnf                # MySQL 核心配置（utf8mb4、时区、连接池调优）
├── init/                     # 【数据库初始化与单源升级 SQL】
│   └── mysql/
│       ├── 01_lilishop.sql   # 数据库基线表结构与脱敏种子数据（自动最先执行）
│       ├── 999_apply_patches.sh # 基线后补丁自动应用脚本（紧随基线执行）
│       ├── patches/          # 基线之后的幂等增量补丁 SQL（自动应用）
│       └── archive/          # 2026-06-10～2026-12-03 历史增量归档（仅老库手动升级）
├── scripts/                  # 【本地联调与数据库运维脚本】
│   ├── dev-env.mjs           # 多端本地启动与进程管理入口
│   ├── dev-env-lib.mjs       # 环境配置检测、网络连通性与端口工具库
│   ├── apply-sql-patches.mjs # 存量数据库一键顺序升级脚本
│   └── cleanup_demo_data.sql # 演示数据手动清理脚本（保留系统底座）
├── docker-compose.yml        # 标准核心中间件编排（MySQL 8 + Redis 7 + healthcheck）
├── docker-compose-lili-source.yml # 全栈源码一键构建编排（中间件 + 3 端后端 + 4 端 Web）
├── docker-compose-minio.yml  # MinIO 对象存储编排文件
├── .env.example              # Compose 环境变量示例模板（密码、端口、数据卷与 PUBLIC_HOST）
├── nginx.conf                # MinIO 集群反向代理配置
├── start-dev.sh / .cmd       # 本地多端联调一键启动入口（Shell / Batch）
└── stop-dev.sh / .cmd        # 本地多端联调一键停止入口（Shell / Batch）
```

---

## 6. 配套源码仓库

本仓库专注于 **容器化编排、中间件配置与数据库脚本**（`docker`）。完整系统由以下四个核心仓库组成：

| 仓库名称 | 职责说明 | 仓库地址 |
| :--- | :--- | :--- |
| **`lilishop`** | 后端服务源码（Spring Boot 4 / Java 21） | [Gitee](https://gitee.com/beijing_hongye_huicheng/lilishop) · [GitHub](https://github.com/lilishop/lilishop) |
| **`lilishop-ui`** | PC 商城 / 商家端 / 运营管理端 / IM Web 前端 | [Gitee](https://gitee.com/beijing_hongye_huicheng/lilishop-ui) |
| **`lilishop-uniapp`** | 买家端 H5 / 微信小程序 / Android & iOS APP | [Gitee](https://gitee.com/beijing_hongye_huicheng/lilishop-uniapp) |
| **`docker`** | 容器化部署编排、镜像与数据库脚本 | [Gitee](https://gitee.com/beijing_hongye_huicheng/docker) · [MySQL 脚本](https://gitee.com/beijing_hongye_huicheng/docker/tree/master/init/mysql) |

---

## 7. 开源与授权

本项目遵循 [Apache-2.0](./LICENSE) 开源协议（版权声明见 [NOTICE](./NOTICE)），版权归 **北京宏业汇成科技有限公司** 所有。允许个人及企业免费用于学习、研究、修改和商业用途（需保留原始版权和许可声明）。参与贡献与安全漏洞上报请参见 [CONTRIBUTING.md](./CONTRIBUTING.md) 与 [SECURITY.md](./SECURITY.md)。

---

## 8. 社区与支持

我们欢迎任何形式的交流与贡献。在提问前，请先查阅 [产品文档](https://bdwx2tfwwt.feishu.cn/wiki/space/7675179368632617952?ccm_open_type=lark_wiki_spaceLink&open_tab_from=wiki_home)，并参考 [《提问的智慧》](https://github.com/ryanhanwu/How-To-Ask-Questions-The-Smart-Way/blob/master/README-zh_CN.md) 以便高效沟通。

- **[在线客服](https://work.weixin.qq.com/kfid/kfc4d8dc24a73c15f44)**
- **微信交流群**:  
  <img src="https://lilishop-wechat.oss-cn-beijing.aliyuncs.com/wechat.jpg" width="200" alt="微信群" />

---


