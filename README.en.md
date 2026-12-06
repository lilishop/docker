<div align="center">
  <img src="https://lilishop-oss.oss-cn-beijing.aliyuncs.com/4c864e133c2944efad1f7282ac8a3b9e.png" width="80" alt="Lilishop Logo" />
  <h1>Lilishop(PickMall) - Containerized Deployment & Operations (Docker)</h1>

  <p>
    <a href="https://github.com/lilishop/docker"><img src="https://img.shields.io/github/stars/lilishop/docker.svg?style=social&logo=github" alt="GitHub Stars" /></a>
    <a href="https://gitee.com/beijing_hongye_huicheng/docker"><img src="https://gitee.com/beijing_hongye_huicheng/docker/badge/star.svg?theme=dark" alt="Gitee Stars" /></a>
    <a href="./LICENSE"><img src="https://img.shields.io/badge/license-Apache--2.0-blue.svg" alt="License" /></a>
    <a href="https://www.docker.com/"><img src="https://img.shields.io/badge/Docker-20.10+-blue.svg" alt="Docker" /></a>
    <a href="https://docs.docker.com/compose/"><img src="https://img.shields.io/badge/Docker%20Compose-2.x-brightgreen.svg" alt="Docker Compose" /></a>
  </p>

  <p>
    <a href="https://pickmall.cn">🏠 Official Website</a> ·
    <a href="https://bdwx2tfwwt.feishu.cn/wiki/space/7675179368632617952?ccm_open_type=lark_wiki_spaceLink&open_tab_from=wiki_home">📖 Documentation</a> ·
    <a href="#2-online-demo">💻 Online Demo</a> ·
    <a href="#8-community--support">💬 WeChat Group</a>
  </p>

  <p>
    <a href="./README.md">简体中文</a> | <b>English</b>
  </p>
</div>

> ⭐ **If you like this project, please click `Star` in the top-right corner to support us! Your Star is our greatest motivation for continuous open-source iteration!**

**LILISHOP** is an open-source e-commerce system built with Spring Boot, Vue 3, and uni-app. It supports B2B2C multi-vendor marketplaces, WeChat Mini Programs, H5, Android/iOS Apps, live-streaming e-commerce, affiliate distribution, and flash sales.

### ✨ Why Choose Lilishop
- 🟢 **True Apache-2.0 License**: Free for commercial use and private secondary development without licensing concerns.
- 🚀 **Out-of-the-Box Containerization**: Clean and lightweight Docker Compose middleware orchestration alongside multi-client local development launch scripts.
- 🧩 **Full-Platform Production-Ready**: Complete operational and runtime environment covering Platform Admin, Seller Panel, PC Mall, Mobile H5, WeChat Mini Program, Mobile Apps, and IM Customer Service.

---

## 1. Overview

**Lilishop** is a feature-complete B2B2C multi-vendor mall system with a decoupled frontend-backend architecture and open-source code across all tiers.  
The backend is built with **Spring Boot 4** (Java 21) offering high cohesion and loose coupling; the frontend covers PC, management panels, H5, Mini Programs, and mobile apps based on **Vue 3** and **uni-app**.

This repository (`docker`) is the **Container Orchestration, Middleware Configuration, and Database Baseline Repository**, providing:
1. **Standard Docker Compose Orchestration**: Streamlined middleware definitions for MySQL 8.x and Redis 7.x.
2. **Local Multi-Repo Development Tools**: Joint-debugging scripts (`start-dev`) that streamline port assignments and reverse proxy setups for multi-frontend and backend development.
3. **Database Baseline & Idempotent Patches**: Full database initialization DDL/DML and dual-safe incremental upgrade patch mechanisms.
4. **Reverse Proxy & Gateway Configurations**: Pre-configured Nginx routing rules for frontend static assets and backend API routing.

- **Official Website**: <https://pickmall.cn>
- **Documentation**: [Product Documentation](https://bdwx2tfwwt.feishu.cn/wiki/space/7675179368632617952?ccm_open_type=lark_wiki_spaceLink&open_tab_from=wiki_home)
- **Gitee Repository**: <https://gitee.com/beijing_hongye_huicheng/docker>
- **GitHub Main Repository**: <https://github.com/lilishop/lilishop>

---

## 2. Online Demo

> **Note**: The verification code for the demo environment is `111111`. The demo environment is deployed from the `master` branch.

| Portal | URL | Demo Credentials |
| :--- | :--- | :--- |
| **Platform Admin Panel (`manager`)** | <https://admin-b2b2c.pickmall.cn> | Account: `admin` / Password: `123456` |
| **Seller / Store Panel (`seller`)** | <https://store-b2b2c.pickmall.cn> | Account: `13011111111` / Password: `111111` |
| **PC Buyer Mall (`buyer`)** | <https://pc-b2b2c.pickmall.cn> | SMS Code Login: `111111` |
| **Mobile H5 (`uni-app`)** | <https://m-b2b2c.pickmall.cn> | SMS Code Login: `111111` |

| WeChat Mini Program | Mobile H5 ([Visit Directly](https://m-b2b2c.pickmall.cn)) |
| :---: | :---: |
| <img src="https://static.pickmall.cn/images/h5-qrcode.png" width="180" alt="WeChat Mini Program QR Code" /> | <img src="https://lilishop-wechat.oss-cn-beijing.aliyuncs.com/h5-qrcode.png" width="180" alt="Mobile H5 QR Code" /> |

---

## 3. Architecture & Key Features

### Key Features
- **Streamlined Production Orchestration**: Standalone Docker Compose recipes for core infrastructure (MySQL, Redis), maintaining lightweight high performance and persistence security.
- **Local Dev Orchestration**: Cross-project launcher for developers holding all source code repositories, managing ports and local environment overrides automatically.
- **Dual-Safe Idempotent Patches**: Database patches employ `CREATE TABLE IF NOT EXISTS` and dynamic column existence checks to guarantee safe executions during automated container bootstrap or manual schema migration.
- **Microservice / Modular Readiness**: Supports decoupled deployment for middleware, backend APIs (`buyer-api`, `manager-api`, `im-api`), and static frontend packages.

### Middleware & Components
| Component / Service | Image / Version | Default Port | Description |
| :--- | :--- | :--- | :--- |
| **MySQL** | `mysql:8.0.30` | `3306` | Core relational database configured with utf8mb4 and optimized connection pool |
| **Redis** | `redis:7.0.4` | `6379` | Distributed cache, session storage, distributed locks, Redisson delayed queues & Redis Streams |
| **Nginx** | `nginx:1.27-alpine` | `80` / `443` | Static frontend delivery and reverse proxy |

### Container Deployment Topology

```mermaid
flowchart LR
  User["Browser / Mobile"] --> BuyerWeb["buyer :10000"] & SellerWeb["seller :10002"] & AdminWeb["manager :10003"] & ImWeb["im :8000"]
  BuyerWeb & User --> BuyerApi["buyer-api :8888"]
  SellerWeb & AdminWeb --> ManagerApi["manager-api :8887"]
  ImWeb & User --> ImApi["im-api :8885"]
  BuyerApi & ManagerApi & ImApi --> Uploads[("Shared Volume: lilishop_uploads")]
  BuyerApi & ManagerApi & ImApi --> MySQL[("MySQL 8.0 :3306")] & Redis[("Redis 7.0 :6379")]
```

---

## 4. Quick Start & Deployment Guide

### 4.1 Prerequisites

- **Option 1 (Middleware-only via Docker Compose)**:
  - **Docker 20.10+** and **Docker Compose v2+** (`docker compose` plugin; legacy `docker-compose` v1 is not recommended).
- **Option 2 (Local Multi-Repo Source Joint-Debugging via `start-dev`)**: In addition to Docker above, install:
  - **JDK 21**: Backend (`lilishop`) runs on Spring Boot 4 / Java 21; make sure both `JAVA_HOME` and `PATH` point to JDK 21.
  - **Apache Maven 3.8+** (**3.9+** recommended): Required to build backend JARs with Java 21 (`mvn -v` must report Java 21; pass `--skip-build` if JARs are pre-built).
  - **Node.js 18+** (20/22 LTS recommended) and **pnpm 9+** (`pnpm@9.11.0` recommended, required by `lilishop-ui` pnpm Workspaces and `@lilishop/shared`).
- Run the built-in preflight check before your first launch to verify toolchain versions, repo paths, and ports in one shot:
  ```bash
  node docker/scripts/dev-env.mjs check
  # Using external MySQL/Redis without local Docker:
  node docker/scripts/dev-env.mjs check --skip-docker
  ```

---

### 4.2 Option 1: Docker Compose Deployment (Middleware-Only or Full-Stack Source Build)

1. **Middleware-only (MySQL 8.0 + Redis 7.0)**:

```bash
cd docker
# Optional: copy .env.example to .env to customize passwords, ports, or volume directories
docker compose up -d
```

- **MySQL 8.0**: Persistent data volume defaults to `../volumes/data/mysqldata` (overridable via `MYSQL_DATA_DIR`).
- **Redis 7.0**: Persistent data volume defaults to `../volumes/data/redisdata` (for legacy installs that used `../volumes/data/redsidata`, set `REDIS_DATA_DIR=../volumes/data/redsidata` in `.env`).

2. **Full-stack source build (MySQL + Redis + 3 backend APIs + 4 Web frontends)**:

When `docker`, `lilishop`, and `lilishop-ui` are cloned side by side under the same parent directory, build and launch the entire stack in one command (all three backend containers share the `lilishop_uploads` volume for `OSS_SETTING=LOCAL`):

```bash
cd docker
docker compose -f docker-compose-lili-source.yml up -d --build
```

> For production deployments, copy `.env.example` to `.env`, switch `SPRING_PROFILES_ACTIVE=prod`, and set a 32+ byte random `LILI_JWT_SECRET` along with strong MySQL/Redis passwords.

---

### 4.3 Option 2: Local Full Environment Joint-Debugging (For Source Development)

When developing across `lilishop`, `lilishop-ui`, and `lilishop-uniapp` repositories in the same directory, run:

- **macOS / Linux**:
  ```bash
  ./docker/start-dev.sh
  ```
- **Windows**:
  ```bat
  docker\start-dev.cmd
  ```

#### Default Port Mappings
| Service | Access URL | Source Directory |
| :--- | :--- | :--- |
| **PC Buyer Mall** | `http://127.0.0.1:10000` | `lilishop-ui/buyer` |
| **Mobile H5 (Optional)** | `http://127.0.0.1:10001` | `lilishop-uniapp` (auto-enabled when `dev:h5` / `uni` CLI / `UNI_HBUILDERX_PLUGINS` is detected; skipped otherwise) |
| **Seller Panel** | `http://127.0.0.1:10002` | `lilishop-ui/seller` |
| **Platform Admin** | `http://127.0.0.1:10003` | `lilishop-ui/manager` |
| **IM Web** | `http://127.0.0.1:8000` | `lilishop-ui/im` |

#### Useful CLI Commands
```bash
# Run preflight environment check (JDK 21 / Maven / Node / pnpm / Docker versions, repos & ports)
node docker/scripts/dev-env.mjs check

# Check status of running dev processes
node docker/scripts/dev-env.mjs status

# Stop all joint-debugging services
node docker/scripts/dev-env.mjs stop

# Reconfigure and restart
node docker/scripts/dev-env.mjs start --reconfigure

# Skip Docker middleware or Maven build when using external services / pre-built JARs
node docker/scripts/dev-env.mjs start --skip-docker --skip-build

# Explicitly skip or require the optional uniapp-h5 service
node docker/scripts/dev-env.mjs start --skip-uniapp
node docker/scripts/dev-env.mjs start --with-uniapp
```

---

### 4.4 Database Initialization & Single-Source SQL Patches

All baseline and incremental SQL scripts are centrally maintained in this `docker` repository (`lilishop` backend stays pure Java without duplicate SQL files):

- **Baseline Schema**: `docker/init/mysql/01_lilishop.sql` holds the full DDL and sanitized baseline seed data as of `2026-12-05` (`OSS_SETTING=LOCAL`, zero embedded cloud/WeChat secrets).
- **Post-Baseline Patches**: `docker/init/mysql/patches/` contains strictly idempotent patches added after `01_lilishop.sql` (e.g. `2026-12-05-outbound-webhook.sql`).
- **Historical Upgrade Archive**: `docker/init/mysql/archive/` holds 51 historical SQL scripts (`2026-06-10`–`2026-12-03`) for upgrading legacy databases created before `2026-12-05`; fresh installs skip it automatically.
- **Deterministic Bootstrapping**:
  - Compose mounts `./init/mysql` to `/docker-entrypoint-initdb.d`;
  - MySQL entrypoint executes `01_lilishop.sql` strictly before `999_apply_patches.sh`, which then applies `patches/*.sql` sequentially;
  - The manual demo-data cleanup script lives under `docker/scripts/cleanup_demo_data.sql` so it never runs during fresh container bootstrapping.
- **Upgrading Existing Databases**:

```bash
# Preview post-baseline patches
node scripts/apply-sql-patches.mjs --dry-run

# Apply patches to a running MySQL container
MYSQL_ROOT_PASSWORD=lilishop node scripts/apply-sql-patches.mjs --container mysql -d lilishop

# Upgrade a pre-2026-12-05 database from a specific date
node scripts/apply-sql-patches.mjs --include-archive --since 2026-11-20 --dry-run
```

---

## 5. Directory Structure

```text
docker
├── config/                   # Middleware configuration templates
│   └── my.cnf                # MySQL configuration (utf8mb4, timezone, connections)
├── init/                     # Single-source database init & upgrade SQL
│   └── mysql/
│       ├── 01_lilishop.sql   # Full baseline schema & sanitized seed data (runs first)
│       ├── 999_apply_patches.sh # Post-baseline patch runner (runs after baseline)
│       ├── patches/          # Idempotent post-baseline patches (auto-applied)
│       └── archive/          # Historical 2026-06-10..2026-12-03 archive (legacy upgrades)
├── scripts/                  # Dev environment & DB maintenance scripts
│   ├── dev-env.mjs           # Multi-repo dev process manager
│   ├── dev-env-lib.mjs       # Dev utility functions and port checks
│   ├── apply-sql-patches.mjs # Incremental SQL patch runner for existing DBs
│   └── cleanup_demo_data.sql # Manual demo-data cleanup script
├── docker-compose.yml        # Core middleware Compose file (MySQL 8 + Redis 7 + healthchecks)
├── docker-compose-lili-source.yml # Full-stack source build Compose file (middleware + 3 APIs + 4 Web apps)
├── docker-compose-minio.yml  # MinIO object storage compose file
├── .env.example              # Environment variable template (passwords, ports, volumes & PUBLIC_HOST)
├── nginx.conf                # MinIO cluster reverse proxy configuration
├── start-dev.sh / .cmd       # One-click dev start script (Shell / Batch)
└── stop-dev.sh / .cmd        # One-click dev stop script (Shell / Batch)
```

---

## 6. Associated Repositories

This repository focuses on **Container Orchestration, Middleware Configuration, and Database Scripts** (`docker`). The complete ecosystem is composed of four main repositories:

| Repository | Purpose | Links |
| :--- | :--- | :--- |
| **`lilishop`** | Backend Services (Spring Boot 4 / Java 21) | [Gitee](https://gitee.com/beijing_hongye_huicheng/lilishop) · [GitHub](https://github.com/lilishop/lilishop) |
| **`lilishop-ui`** | PC Mall / Seller Panel / Admin Panel / IM Web Frontend | [Gitee](https://gitee.com/beijing_hongye_huicheng/lilishop-ui) |
| **`lilishop-uniapp`** | Buyer H5 / WeChat Mini Program / Android & iOS Apps | [Gitee](https://gitee.com/beijing_hongye_huicheng/lilishop-uniapp) |
| **`docker`** | Container Orchestration, Middleware & DB Scripts | [Gitee](https://gitee.com/beijing_hongye_huicheng/docker) · [MySQL Scripts](https://gitee.com/beijing_hongye_huicheng/docker/tree/master/init/mysql) |

---

## 7. License & Intellectual Property

This project is licensed under the [Apache-2.0 License](./LICENSE) (see [NOTICE](./NOTICE)), copyright owned by **Beijing Hongye Huicheng Technology Co., Ltd. (北京宏业汇成科技有限公司)**. Free for personal and commercial use, research, and modification, provided the original copyright and license notice are preserved. See [CONTRIBUTING.md](./CONTRIBUTING.md) and [SECURITY.md](./SECURITY.md) for contribution workflow and private vulnerability reporting.

---

## 8. Community & Support

We welcome questions and contributions! Please refer to the [Product Documentation](https://bdwx2tfwwt.feishu.cn/wiki/space/7675179368632617952?ccm_open_type=lark_wiki_spaceLink&open_tab_from=wiki_home) before asking questions.

- **[Online Support](https://work.weixin.qq.com/kfid/kfc4d8dc24a73c15f44)**
- **WeChat Group**:  
  <img src="https://lilishop-wechat.oss-cn-beijing.aliyuncs.com/wechat.jpg" width="200" alt="WeChat Community Group" />

---

## 9. Roadmap

### ✅ Completed Features
| Module | Module |
| :--- | :--- |
| ✅ Timed Product Shelf / Off-shelf | ✅ Product / Member Grouping |
| ✅ Virtual Sales Counts | ✅ Special VAT Invoices |
| ✅ Pinned Comments | ✅ Member Level System |
| ✅ Shopping Cards | ✅ Tencent Cloud Live Streaming |
| ✅ Electronic Card/Key Products | ✅ Two-Tier Distribution System |
| ✅ Scheduled Task Center | ✅ Appointment & Service Products |
| ✅ Theme Color Configuration | ✅ No-Shipment Fulfillment Mode |
| ✅ Multi-dimensional Analytics | ✅ Operations & Financial Reports |
| ✅ Category Navigation Templates | ✅ Mobile Floor Decoration Suite |
| ✅ PC Floor Decoration Refactoring | ✅ Unified Header Navigation |
| ✅ Independent PC Store List | ✅ Sensitive Words Scenario Filtering |

### 🔜 Upcoming Features
- 🔜 Store Settlement Summary & Ledger
- 🔜 Payment Methods & Financial Analytics
- 🔜 WeChat Channels Store Integration
- 🔜 Douyin Store Integration
- 🔜 WeChat Mini-Program Native Refactoring & Experience Alignment
- 🔜 OpenAPI Platform & Developer Center
