/**
 * Docker Compose 编排与仓库瘦身契约测试：
 * 校验无私有镜像/退役中间件残留、健康检查与共享上传卷配置齐全，且保留用户指定的离线 docker-compose 二进制。
 *
 * @author Bulbasaur
 * @since 2026-12-06
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DOCKER_ROOT = path.resolve(__dirname, '..');

test('docker-compose.yml stays lean with MySQL/Redis healthchecks and configurable REDIS_DATA_DIR', () => {
  const compose = fs.readFileSync(path.join(DOCKER_ROOT, 'docker-compose.yml'), 'utf8');

  assert.doesNotMatch(compose, /^version:/m, 'Compose v2 不应保留已废弃的顶层 version 字段');
  assert.doesNotMatch(compose, /harbor\.dllll\.xyz/i, '不得引用私有镜像仓库');
  assert.doesNotMatch(compose, /elasticsearch|kibana|logstash|rocketmq|xxl-job/i, '不得残留已剥离中间件定义');
  assert.match(compose, /image:\s*mysql:8\.0\.30/);
  assert.match(compose, /image:\s*redis:7\.0\.4/);
  assert.match(compose, /mysqladmin ping/);
  assert.match(compose, /redis-cli ping/);
  assert.match(compose, /\$\{REDIS_DATA_DIR:-\.\.\/volumes\/data\/redisdata\}:\/data/);
});

test('docker-compose-lili-source.yml orchestrates full stack with public images, healthchecks, and shared uploads volume', () => {
  const sourceCompose = fs.readFileSync(path.join(DOCKER_ROOT, 'docker-compose-lili-source.yml'), 'utf8');

  assert.doesNotMatch(sourceCompose, /harbor\.dllll\.xyz/i, '不得引用私有镜像仓库');
  assert.doesNotMatch(sourceCompose, /elasticsearch|kibana|logstash|rocketmq|xxl-job/i);

  for (const service of ['mysql:', 'redis:', 'buyer-api:', 'manager-api:', 'im-api:', 'buyer:', 'seller:', 'manager:', 'im:']) {
    assert.ok(sourceCompose.includes(`  ${service}`), `缺少全栈服务定义：${service}`);
  }

  const uploadMounts = sourceCompose.match(/lilishop_uploads:\/app\/data\/uploads/g) || [];
  assert.equal(uploadMounts.length, 3, '三端后端容器必须共同挂载 lilishop_uploads:/app/data/uploads');
  assert.match(sourceCompose, /condition:\s*service_healthy/);
  assert.match(sourceCompose, /SPRING_PROFILES_ACTIVE:\s*\$\{SPRING_PROFILES_ACTIVE:-dev\}/);
  assert.match(sourceCompose, /LILI_IM_WS_URL:/);
});

test('retired ES/RocketMQ leftovers are removed while preserved assets remain intact', () => {
  for (const removed of [
    'config/ik',
    'config/application',
    'config/broker.conf',
    'config/logstash-springboot.conf',
    'config/lili_goods.json',
    '.env',
  ]) {
    assert.equal(fs.existsSync(path.join(DOCKER_ROOT, removed)), false, `退役残留应已移除：${removed}`);
  }

  for (const preserved of [
    'init/docker-compose/docker-compose-linux-x86_64',
    'nginx.conf',
    'docker-compose-minio.yml',
    'config/my.cnf',
    '.env.example',
  ]) {
    assert.equal(fs.existsSync(path.join(DOCKER_ROOT, preserved)), true, `必需/保留文件不应缺失：${preserved}`);
  }
});
