import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';

import {
  buildRuntimeConfig,
  normalizeBaseUrl,
  renderPcConfig,
  renderUniappEnv,
  resolveBackendJarPath,
} from './dev-env-lib.mjs';

test('normalizeBaseUrl removes trailing slashes and whitespace', () => {
  assert.equal(normalizeBaseUrl(' http://127.0.0.1:8080/// '), 'http://127.0.0.1:8080');
});

test('buildRuntimeConfig derives local service URLs from host defaults', () => {
  const config = buildRuntimeConfig({ host: '127.0.0.1' });

  assert.equal(config.apiBaseUrl, 'http://127.0.0.1:8080');
  assert.equal(config.buyerPcUrl, 'http://127.0.0.1:10000');
  assert.equal(config.uniappH5Url, 'http://127.0.0.1:10001');
  assert.equal(config.sellerUrl, 'http://127.0.0.1:10002');
  assert.equal(config.managerUrl, 'http://127.0.0.1:10003');
  assert.equal(config.imWebUrl, 'http://127.0.0.1:8000');
  assert.equal(config.imWsUrl, 'ws://127.0.0.1:8080/lili/webSocket');
});

test('renderPcConfig keeps per-app API prefix while sharing one backend base URL', () => {
  const output = renderPcConfig({
    apiBaseUrl: 'http://127.0.0.1:8080',
    buyerPcUrl: 'http://127.0.0.1:10000',
    uniappH5Url: 'http://127.0.0.1:10001',
    prefix: '/store',
  });

  assert.match(output, /var BASE = /);
  assert.match(output, /seller: "http:\/\/127\.0\.0\.1:8080"/);
  assert.match(output, /PREFIX: "\/store"/);
  assert.match(output, /PC_URL: "http:\/\/127\.0\.0\.1:10000"/);
  assert.match(output, /WAP_URL: "http:\/\/127\.0\.0\.1:10001"/);
});

test('renderUniappEnv emits Vue CLI env values for H5 startup', () => {
  const output = renderUniappEnv({
    apiBaseUrl: 'http://127.0.0.1:8080',
    uniappH5Url: 'http://127.0.0.1:10001',
    imWebUrl: 'http://127.0.0.1:8000',
    imWsUrl: 'ws://127.0.0.1:8080/lili/webSocket',
  });

  assert.match(output, /VUE_APP_API_BASE_URL=http:\/\/127\.0\.0\.1:8080/);
  assert.match(output, /VUE_APP_WAP_URL=http:\/\/127\.0\.0\.1:10001/);
  assert.match(output, /VUE_APP_IM_WEB_URL=http:\/\/127\.0\.0\.1:8000/);
  assert.match(output, /VUE_APP_IM_WS_URL=ws:\/\/127\.0\.0\.1:8080\/lili\/webSocket/);
});

test('resolveBackendJarPath finds latest executable jar and skips non-boot archives', () => {
  const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'lilishop-jar-test-'));
  try {
    const targetDir = path.join(tempRoot, 'buyer-api', 'target');
    fs.mkdirSync(targetDir, { recursive: true });

    const oldJar = path.join(targetDir, 'buyer-api-5.0.1.jar');
    const newJar = path.join(targetDir, 'buyer-api-5.0.2.jar');
    fs.writeFileSync(oldJar, 'old');
    fs.writeFileSync(newJar, 'new');
    fs.writeFileSync(path.join(targetDir, 'buyer-api-5.0.2.jar.original'), 'orig');
    fs.writeFileSync(path.join(targetDir, 'buyer-api-5.0.2-sources.jar'), 'src');
    fs.writeFileSync(path.join(targetDir, 'buyer-api-5.0.2-plain.jar'), 'plain');

    const olderTime = new Date(Date.now() - 10_000);
    const newerTime = new Date();
    fs.utimesSync(oldJar, olderTime, olderTime);
    fs.utimesSync(newJar, newerTime, newerTime);

    assert.equal(resolveBackendJarPath(tempRoot, 'buyer-api'), newJar);
  } finally {
    fs.rmSync(tempRoot, { recursive: true, force: true });
  }
});

test('resolveBackendJarPath throws actionable error when executable jar is missing', () => {
  const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'lilishop-jar-empty-'));
  try {
    assert.throws(() => resolveBackendJarPath(tempRoot, 'im-api'), /未找到后端打包目录/);
    const targetDir = path.join(tempRoot, 'im-api', 'target');
    fs.mkdirSync(targetDir, { recursive: true });
    fs.writeFileSync(path.join(targetDir, 'im-api-5.0.2-sources.jar'), 'src');
    assert.throws(() => resolveBackendJarPath(tempRoot, 'im-api'), /未找到可执行 JAR/);
  } finally {
    fs.rmSync(tempRoot, { recursive: true, force: true });
  }
});
