import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';

import {
  buildRuntimeConfig,
  checkPrerequisites,
  formatPrerequisiteReport,
  normalizeBaseUrl,
  parseDockerComposeVersion,
  parseDockerVersion,
  parseJavaVersion,
  parseMavenInfo,
  parseSemver,
  renderPcConfig,
  renderUniappEnv,
  resolveBackendJarPath,
  resolveFrontendPackageManager,
  resolveUniappH5Launch,
  resolveUniappServiceDecision,
} from './dev-env-lib.mjs';

test('normalizeBaseUrl removes trailing slashes and whitespace', () => {
  assert.equal(normalizeBaseUrl(' http://127.0.0.1:8080/// '), 'http://127.0.0.1:8080');
});

test('buildRuntimeConfig derives local service URLs from host defaults', () => {
  const config = buildRuntimeConfig({ host: '127.0.0.1' });

  assert.equal(config.apiBaseUrl, 'http://127.0.0.1:8080');
  assert.equal(config.buyerApiUrl, 'http://127.0.0.1:8888');
  assert.equal(config.managerApiUrl, 'http://127.0.0.1:8887');
  assert.equal(config.imApiUrl, 'http://127.0.0.1:8885');
  assert.equal(config.buyerPcUrl, 'http://127.0.0.1:10000');
  assert.equal(config.uniappH5Url, 'http://127.0.0.1:10001');
  assert.equal(config.sellerUrl, 'http://127.0.0.1:10002');
  assert.equal(config.managerUrl, 'http://127.0.0.1:10003');
  assert.equal(config.imWebUrl, 'http://127.0.0.1:8000');
  assert.equal(config.imWsUrl, 'ws://127.0.0.1:8885/lili/webSocket');
});

test('buildRuntimeConfig derives imWsUrl protocol and host from custom imApiUrl', () => {
  const httpsConfig = buildRuntimeConfig({ imApiUrl: 'https://im.example.com/' });
  assert.equal(httpsConfig.imWsUrl, 'wss://im.example.com/lili/webSocket');

  const customPortConfig = buildRuntimeConfig({ imApiUrl: 'http://192.168.1.10:9885' });
  assert.equal(customPortConfig.imWsUrl, 'ws://192.168.1.10:9885/lili/webSocket');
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

test('renderUniappEnv emits VITE_* and legacy VUE_APP_* env values for H5 startup', () => {
  const output = renderUniappEnv({
    apiBaseUrl: 'http://127.0.0.1:8080',
    buyerApiUrl: 'http://127.0.0.1:8888/',
    managerApiUrl: 'http://127.0.0.1:8887/',
    imApiUrl: 'http://127.0.0.1:8885/',
    uniappH5Url: 'http://127.0.0.1:10001/',
    imWebUrl: 'http://127.0.0.1:8000/',
    imWsUrl: 'ws://127.0.0.1:8885/lili/webSocket/',
  });

  assert.match(output, /VITE_BUYER_API_URL=http:\/\/127\.0\.0\.1:8888/);
  assert.match(output, /VITE_STORE_API_URL=http:\/\/127\.0\.0\.1:8887/);
  assert.match(output, /VITE_IM_API_URL=http:\/\/127\.0\.0\.1:8885/);
  assert.match(output, /VITE_IM_WEB_SRC=http:\/\/127\.0\.0\.1:8000/);
  assert.match(output, /VITE_IM_WS_URL=ws:\/\/127\.0\.0\.1:8885\/lili\/webSocket/);
  assert.match(output, /VUE_APP_API_BASE_URL=http:\/\/127\.0\.0\.1:8888/);
  assert.match(output, /VUE_APP_WAP_URL=http:\/\/127\.0\.0\.1:10001/);
  assert.match(output, /VUE_APP_IM_WEB_URL=http:\/\/127\.0\.0\.1:8000/);
  assert.match(output, /VUE_APP_IM_WS_URL=ws:\/\/127\.0\.0\.1:8885\/lili\/webSocket/);

  const fallbackOutput = renderUniappEnv({
    apiBaseUrl: 'http://127.0.0.1:8080',
    uniappH5Url: 'http://127.0.0.1:10001',
    imWebUrl: 'http://127.0.0.1:8000',
    imWsUrl: 'ws://127.0.0.1:8080/lili/webSocket',
  });
  assert.match(fallbackOutput, /VITE_BUYER_API_URL=http:\/\/127\.0\.0\.1:8080/);
  assert.match(fallbackOutput, /VITE_STORE_API_URL=http:\/\/127\.0\.0\.1:8080/);
  assert.match(fallbackOutput, /VITE_IM_API_URL=http:\/\/127\.0\.0\.1:8080/);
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

test('resolveUniappH5Launch prefers npm dev:h5 script when present', () => {
  const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'lilishop-uniapp-script-'));
  try {
    fs.writeFileSync(
      path.join(tempRoot, 'package.json'),
      JSON.stringify({ scripts: { 'dev:h5': 'uni' } }),
    );
    const launch = resolveUniappH5Launch(tempRoot, 10001, { isWindows: false, env: {} });

    assert.equal(launch.runnable, true);
    assert.equal(launch.mode, 'npm-script');
    assert.equal(launch.command, 'npm');
    assert.deepEqual(launch.args, ['run', 'dev:h5', '--', '--host', '0.0.0.0', '--port', '10001']);
    assert.equal(launch.env.UNI_PLATFORM, 'h5');
  } finally {
    fs.rmSync(tempRoot, { recursive: true, force: true });
  }
});

test('resolveUniappH5Launch falls back to local uni CLI or UNI_HBUILDERX_PLUGINS', () => {
  const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'lilishop-uniapp-cli-'));
  try {
    fs.writeFileSync(path.join(tempRoot, 'package.json'), JSON.stringify({ scripts: {} }));

    const localBinDir = path.join(tempRoot, 'node_modules', '.bin');
    fs.mkdirSync(localBinDir, { recursive: true });
    const localUni = path.join(localBinDir, 'uni');
    fs.writeFileSync(localUni, '#!/usr/bin/env node\n');

    const localLaunch = resolveUniappH5Launch(tempRoot, 10001, { isWindows: false, env: {} });
    assert.equal(localLaunch.runnable, true);
    assert.equal(localLaunch.mode, 'local-uni-cli');
    assert.equal(localLaunch.command, localUni);
    assert.deepEqual(localLaunch.args, ['--host', '0.0.0.0', '--port', '10001']);

    fs.rmSync(localUni);
    const pluginsDir = path.join(tempRoot, 'hx-plugins');
    const uniJs = path.join(
      pluginsDir,
      'uniapp-cli-vite',
      'node_modules',
      '@dcloudio',
      'vite-plugin-uni',
      'bin',
      'uni.js',
    );
    fs.mkdirSync(path.dirname(uniJs), { recursive: true });
    fs.writeFileSync(uniJs, '// stub');

    const hxLaunch = resolveUniappH5Launch(tempRoot, 10001, {
      isWindows: true,
      env: { UNI_HBUILDERX_PLUGINS: pluginsDir },
      nodeExecPath: '/usr/bin/node',
    });
    assert.equal(hxLaunch.runnable, true);
    assert.equal(hxLaunch.mode, 'hbuilderx-vite');
    assert.equal(hxLaunch.command, '/usr/bin/node');
    assert.deepEqual(hxLaunch.args, [uniJs, '--host', '0.0.0.0', '--port', '10001']);
    assert.equal(hxLaunch.env.UNI_HBUILDERX_PLUGINS, pluginsDir);
  } finally {
    fs.rmSync(tempRoot, { recursive: true, force: true });
  }
});

test('resolveUniappServiceDecision handles optional skip, forced --with-uniapp, and flag conflict', () => {
  const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'lilishop-uniapp-opt-'));
  try {
    fs.writeFileSync(path.join(tempRoot, 'package.json'), JSON.stringify({ scripts: {} }));

    const defaultDecision = resolveUniappServiceDecision({
      uniappDir: tempRoot,
      port: 10001,
      env: {},
    });
    assert.equal(defaultDecision.enabled, false);
    assert.match(defaultDecision.reason, /dev:h5/);

    const skipDecision = resolveUniappServiceDecision({
      uniappDir: tempRoot,
      port: 10001,
      skipUniapp: true,
      env: {},
    });
    assert.equal(skipDecision.enabled, false);
    assert.match(skipDecision.reason, /--skip-uniapp/);

    assert.throws(
      () => resolveUniappServiceDecision({ uniappDir: tempRoot, port: 10001, withUniapp: true, env: {} }),
      /无法启动 uniapp-h5/,
    );

    assert.throws(
      () =>
        resolveUniappServiceDecision({
          uniappDir: tempRoot,
          port: 10001,
          withUniapp: true,
          skipUniapp: true,
        }),
      /不能同时使用/,
    );
  } finally {
    fs.rmSync(tempRoot, { recursive: true, force: true });
  }
});

test('parseJavaVersion handles legacy 1.8.x and modern JDK 17/21 outputs', () => {
  assert.deepEqual(
    parseJavaVersion('java version "1.8.0_181"\nJava(TM) SE Runtime Environment'),
    { major: 8, raw: '1.8.0_181' },
  );
  assert.deepEqual(
    parseJavaVersion('openjdk version "17.0.12" 2024-07-16'),
    { major: 17, raw: '17.0.12' },
  );
  assert.deepEqual(
    parseJavaVersion('openjdk version "21.0.3" 2024-04-16 LTS'),
    { major: 21, raw: '21.0.3' },
  );
  assert.deepEqual(parseJavaVersion('openjdk 21.0.5 2024-10-15'), { major: 21, raw: '21.0.5' });
});

test('parseMavenInfo parses Maven version and runtime Java version including JDK 8', () => {
  const jdk8Maven = parseMavenInfo(
    'Apache Maven 3.8.5 (hash)\nMaven home: /opt/maven\nJava version: 1.8.0_181, vendor: Oracle Corporation',
  );
  assert.equal(jdk8Maven.maven?.raw, '3.8.5');
  assert.deepEqual(jdk8Maven.java, { major: 8, raw: '1.8.0_181' });

  const jdk21Maven = parseMavenInfo(
    'Apache Maven 3.9.9 (hash)\nJava version: 21.0.3, vendor: Oracle Corporation',
  );
  assert.equal(jdk21Maven.maven?.raw, '3.9.9');
  assert.deepEqual(jdk21Maven.java, { major: 21, raw: '21.0.3' });
});

test('parseSemver, parseDockerVersion, and parseDockerComposeVersion parse standard CLI outputs', () => {
  assert.deepEqual(parseSemver('v22.14.0'), { major: 22, minor: 14, patch: 0, raw: '22.14.0' });
  assert.deepEqual(parseDockerVersion('Docker version 27.3.1, build ce12230'), {
    major: 27,
    minor: 3,
    patch: 1,
    raw: '27.3.1',
  });
  assert.deepEqual(parseDockerComposeVersion('Docker Compose version v2.29.7-desktop.1'), {
    major: 2,
    minor: 29,
    patch: 7,
    raw: '2.29.7',
  });
});

test('resolveFrontendPackageManager chooses pnpm without -- separator for pnpm workspace and falls back to npm', () => {
  const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'lilishop-pkg-mgr-'));
  try {
    const npmMgr = resolveFrontendPackageManager(tempRoot, { isWindows: false });
    assert.equal(npmMgr.manager, 'npm');
    assert.equal(npmMgr.workspaceRootInstall, false);
    assert.deepEqual(npmMgr.runArgs('dev', ['--host', '0.0.0.0', '--port', '10000']), [
      'run',
      'dev',
      '--',
      '--host',
      '0.0.0.0',
      '--port',
      '10000',
    ]);

    fs.writeFileSync(path.join(tempRoot, 'pnpm-workspace.yaml'), 'packages:\n  - buyer\n');
    const pnpmMgr = resolveFrontendPackageManager(tempRoot, { isWindows: true });
    assert.equal(pnpmMgr.manager, 'pnpm');
    assert.equal(pnpmMgr.command, 'pnpm.cmd');
    assert.equal(pnpmMgr.workspaceRootInstall, true);
    assert.deepEqual(pnpmMgr.runArgs('dev', ['--host', '0.0.0.0', '--port', '10000']), [
      'run',
      'dev',
      '--host',
      '0.0.0.0',
      '--port',
      '10000',
    ]);
  } finally {
    fs.rmSync(tempRoot, { recursive: true, force: true });
  }
});

test('checkPrerequisites passes with valid toolchain and warns when Docker daemon is stopped', () => {
  const responses = new Map([
    ['node -v', { ok: true, stdout: 'v22.11.0\n' }],
    ['pnpm -v', { ok: true, stdout: '9.11.0\n' }],
    ['java -version', { ok: true, stderr: 'openjdk version "21.0.3" 2024-04-16\n' }],
    ['mvn -v', { ok: true, stdout: 'Apache Maven 3.9.9\nJava version: 21.0.3, vendor: Eclipse Adoptium\n' }],
    ['docker --version', { ok: true, stdout: 'Docker version 27.3.1, build ce12230\n' }],
    ['docker compose version', { ok: true, stdout: 'Docker Compose version v2.29.7\n' }],
    ['docker info --format {{.ServerVersion}}', { ok: false, stderr: 'Cannot connect to Docker daemon' }],
  ]);

  const report = checkPrerequisites({
    usePnpm: true,
    probe: (cmd, args) => responses.get(`${cmd} ${args.join(' ')}`) || { ok: false },
  });

  assert.equal(report.ok, true);
  assert.equal(report.items.find((i) => i.id === 'java')?.status, 'pass');
  assert.equal(report.items.find((i) => i.id === 'maven')?.status, 'pass');
  assert.equal(report.items.find((i) => i.id === 'docker-daemon')?.status, 'warn');

  const formatted = formatPrerequisiteReport(report);
  assert.match(formatted, /\[PASS\] Java \(JDK\)/);
  assert.match(formatted, /\[WARN\] Docker Daemon/);
});

test('checkPrerequisites catches JDK 8, Maven JAVA_HOME mismatch, low Node/pnpm, and supports skip flags', () => {
  const mismatchResponses = new Map([
    ['node -v', { ok: true, stdout: 'v16.20.2\n' }],
    ['pnpm -v', { ok: true, stdout: '8.15.0\n' }],
    ['java -version', { ok: true, stderr: 'openjdk version "21.0.3"\n' }],
    ['mvn -v', { ok: true, stdout: 'Apache Maven 3.8.5\nJava version: 1.8.0_181, vendor: Oracle\n' }],
    ['docker --version', { ok: false }],
    ['docker compose version', { ok: false }],
  ]);

  const failedReport = checkPrerequisites({
    usePnpm: true,
    probe: (cmd, args) => mismatchResponses.get(`${cmd} ${args.join(' ')}`) || { ok: false },
  });

  assert.equal(failedReport.ok, false);
  assert.equal(failedReport.items.find((i) => i.id === 'node')?.status, 'fail');
  assert.equal(failedReport.items.find((i) => i.id === 'pnpm')?.status, 'fail');
  assert.equal(failedReport.items.find((i) => i.id === 'java')?.status, 'pass');
  const mavenItem = failedReport.items.find((i) => i.id === 'maven');
  assert.equal(mavenItem?.status, 'fail');
  assert.match(mavenItem?.hint || '', /JAVA_HOME/);
  assert.equal(failedReport.items.find((i) => i.id === 'docker')?.status, 'fail');

  const skippedReport = checkPrerequisites({
    skipDocker: true,
    skipBuild: true,
    usePnpm: true,
    probe: (cmd, args) => {
      const key = `${cmd} ${args.join(' ')}`;
      if (key === 'node -v') return { ok: true, stdout: 'v21.1.0\n' };
      if (key === 'pnpm -v') return { ok: true, stdout: '9.11.0\n' };
      if (key === 'java -version') return { ok: true, stderr: 'openjdk version "21.0.3"\n' };
      return { ok: false };
    },
  });

  assert.equal(skippedReport.ok, true);
  assert.equal(skippedReport.items.find((i) => i.id === 'maven')?.status, 'skip');
  assert.equal(skippedReport.items.find((i) => i.id === 'docker')?.status, 'skip');
  assert.equal(skippedReport.items.find((i) => i.id === 'docker-compose')?.status, 'skip');
});
