#!/usr/bin/env node
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import readline from 'node:readline/promises';
import { stdin as input, stdout as output } from 'node:process';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

import {
  buildRuntimeConfig,
  checkPrerequisites,
  formatPrerequisiteReport,
  isPortListening,
  parseUrlPort,
  renderBackendOverride,
  renderImEnv,
  renderPcConfig,
  renderUniappEnv,
  resolveBackendJarPath,
  resolveFrontendPackageManager,
  resolveUniappServiceDecision,
  waitForPort,
} from './dev-env-lib.mjs';

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const dockerDir = path.resolve(scriptDir, '..');
const workspaceDir = path.resolve(dockerDir, '..');
const backendDir = path.join(workspaceDir, 'lilishop');
const uiDir = path.join(workspaceDir, 'lilishop-ui');
const uniappDir = path.join(workspaceDir, 'lilishop-uniapp');
const runtimeDir = path.join(dockerDir, '.runtime');
const logsDir = path.join(runtimeDir, 'logs');
const configPath = path.join(runtimeDir, 'dev-env.json');
const pidPath = path.join(runtimeDir, 'pids.json');
const backendOverridePath = path.join(runtimeDir, 'lilishop-application-local.yml');

const args = process.argv.slice(2);
const command = args.find((arg) => !arg.startsWith('-')) || 'start';
const flags = new Set(args.filter((arg) => arg.startsWith('-')));
const frontendPkgManager = resolveFrontendPackageManager(uiDir, { isWindows: isWindows() });

const coreServices = [
  {
    name: 'buyer-api',
    cwd: backendDir,
    install: null,
    command: 'java',
    args: (config) => [
      '-jar',
      resolveBackendJarPath(backendDir, 'buyer-api'),
      '--spring.profiles.active=dev',
      `--spring.config.additional-location=${pathToFileURL(backendOverridePath).href}`,
      `--server.port=${parseUrlPort(config.buyerApiUrl)}`,
    ],
    port: (config) => parseUrlPort(config.buyerApiUrl),
  },
  {
    name: 'manager-api',
    cwd: backendDir,
    install: null,
    command: 'java',
    args: (config) => [
      '-jar',
      resolveBackendJarPath(backendDir, 'manager-api'),
      '--spring.profiles.active=dev',
      `--spring.config.additional-location=${pathToFileURL(backendOverridePath).href}`,
      `--server.port=${parseUrlPort(config.managerApiUrl)}`,
    ],
    port: (config) => parseUrlPort(config.managerApiUrl),
  },
  {
    name: 'im-api',
    cwd: backendDir,
    install: null,
    command: 'java',
    args: (config) => [
      '-jar',
      resolveBackendJarPath(backendDir, 'im-api'),
      '--spring.profiles.active=dev',
      `--spring.config.additional-location=${pathToFileURL(backendOverridePath).href}`,
      `--server.port=${parseUrlPort(config.imApiUrl)}`,
    ],
    port: (config) => parseUrlPort(config.imApiUrl),
  },
  {
    name: 'buyer',
    cwd: path.join(uiDir, 'buyer'),
    install: 'ui-workspace',
    command: () => frontendPkgManager.command,
    args: (config) => frontendPkgManager.runArgs('dev', webServeArgs(parseUrlPort(config.buyerPcUrl), false)),
    port: (config) => parseUrlPort(config.buyerPcUrl),
  },
  {
    name: 'seller',
    cwd: path.join(uiDir, 'seller'),
    install: 'ui-workspace',
    command: () => frontendPkgManager.command,
    args: (config) => frontendPkgManager.runArgs('dev', webServeArgs(parseUrlPort(config.sellerUrl), false)),
    port: (config) => parseUrlPort(config.sellerUrl),
  },
  {
    name: 'manager',
    cwd: path.join(uiDir, 'manager'),
    install: 'ui-workspace',
    command: () => frontendPkgManager.command,
    args: (config) => frontendPkgManager.runArgs('dev', webServeArgs(parseUrlPort(config.managerUrl), false)),
    port: (config) => parseUrlPort(config.managerUrl),
  },
  {
    name: 'im',
    cwd: path.join(uiDir, 'im'),
    install: 'ui-workspace',
    command: () => frontendPkgManager.command,
    args: (config) => frontendPkgManager.runArgs('dev', webServeArgs(parseUrlPort(config.imWebUrl), false)),
    port: (config) => parseUrlPort(config.imWebUrl),
  },
];

/**
 * 组装本次实际启动的服务清单，将 uniapp-h5 作为可选的纯 CLI Vite 服务按探测结果或显式参数决定是否启用。
 *
 * @param {ReturnType<typeof buildRuntimeConfig>} config 本地运行时配置
 * @returns {{ activeServices: typeof coreServices, uniappDecision: ReturnType<typeof resolveUniappServiceDecision> }}
 */
function resolveActiveServices(config) {
  const uniappPort = parseUrlPort(config.uniappH5Url);
  const uniappDecision = resolveUniappServiceDecision({
    uniappDir,
    port: uniappPort,
    withUniapp: flags.has('--with-uniapp'),
    skipUniapp: flags.has('--skip-uniapp'),
    isWindows: isWindows(),
  });

  if (!uniappDecision.enabled || !uniappDecision.launch) {
    return { activeServices: coreServices, uniappDecision };
  }

  const { launch } = uniappDecision;
  return {
    activeServices: [
      ...coreServices,
      {
        name: 'uniapp-h5',
        cwd: uniappDir,
        install: Boolean(launch.install),
        command: launch.command,
        args: () => launch.args,
        env: () => launch.env || {},
        port: () => uniappPort,
      },
    ],
    uniappDecision,
  };
}

async function main() {
  if (command === 'help' || flags.has('--help') || flags.has('-h')) {
    printHelp();
    return;
  }

  ensureRuntimeDirs();

  if (command === 'check') {
    const ok = await runEnvironmentCheck();
    if (!ok) {
      process.exitCode = 1;
    }
    return;
  }

  if (command === 'stop') {
    await stopServices();
    return;
  }

  if (command === 'status') {
    printStatus();
    return;
  }

  if (command === 'config') {
    assertWorkspace();
    const config = await loadOrPromptConfig(true);
    await writeLocalConfig(config);
    printUrls(config);
    return;
  }

  if (command !== 'start') {
    throw new Error(`未知命令：${command}。可用命令：start、check、stop、status、config、help`);
  }

  assertWorkspace();
  assertRequiredCommands();

  const config = await loadOrPromptConfig(flags.has('--reconfigure'));
  await writeLocalConfig(config);
  const { activeServices, uniappDecision } = resolveActiveServices(config);

  if (!uniappDecision.enabled) {
    console.log(`[uniapp-h5] 已作为可选服务跳过：${uniappDecision.reason}`);
  }

  if (flags.has('--dry-run')) {
    console.log('dry-run：已生成本地配置，未启动 Docker、中间件或业务进程。');
    printUrls(config, uniappDecision);
    return;
  }

  if (!flags.has('--skip-docker')) {
    runChecked('docker', ['compose', 'up', '-d'], dockerDir);
    await waitForMiddleware();
  }

  if (!flags.has('--skip-install')) {
    installDependencies(activeServices);
  }

  if (!flags.has('--skip-build')) {
    buildBackend();
  }

  await stopServices({ quiet: true });
  startServices(config, activeServices);
  await waitForServices(config, activeServices);
  printUrls(config, uniappDecision);
}

function ensureRuntimeDirs() {
  fs.mkdirSync(logsDir, { recursive: true });
}

function assertWorkspace() {
  const requiredPaths = [
    dockerDir,
    backendDir,
    path.join(backendDir, 'pom.xml'),
    path.join(backendDir, 'buyer-api', 'pom.xml'),
    path.join(backendDir, 'manager-api', 'pom.xml'),
    path.join(backendDir, 'im-api', 'pom.xml'),
    uiDir,
  ];

  for (const currentPath of requiredPaths) {
    if (!fs.existsSync(currentPath)) {
      throw new Error(`缺少必要路径：${currentPath}`);
    }
  }
}

/**
 * 探测单个外部命令的退出状态与标准输出/错误文本（用于工具链版本与状态检查）。
 *
 * @param {string} commandName 可执行命令名
 * @param {string[]} commandArgs 命令参数数组
 * @returns {{ ok: boolean, stdout: string, stderr: string, status: number | null }}
 */
function probeCommand(commandName, commandArgs) {
  const result = spawnSync(commandName, commandArgs, {
    encoding: 'utf8',
    shell: isWindows(),
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  return {
    ok: !result.error && result.status === 0,
    stdout: result.stdout || '',
    stderr: result.stderr || '',
    status: result.status,
  };
}

/**
 * 校验本地联调所需的前置命令行工具及版本下限；不满足时一次性输出完整体检项再抛出异常。
 */
function assertRequiredCommands() {
  const report = checkPrerequisites({
    skipDocker: flags.has('--skip-docker'),
    skipBuild: flags.has('--skip-build'),
    usePnpm: frontendPkgManager.manager === 'pnpm',
    checkDockerDaemon: !flags.has('--dry-run'),
    probe: probeCommand,
  });

  const warnings = report.items.filter((item) => item.status === 'warn');
  if (report.ok && warnings.length > 0) {
    console.warn('\n前置环境提示：');
    console.warn(formatPrerequisiteReport({ ok: true, items: warnings }));
  }

  if (!report.ok) {
    console.error('\n前置环境检查未通过：');
    console.error(formatPrerequisiteReport(report));
    const failedLabels = report.items
      .filter((item) => item.status === 'fail')
      .map((item) => item.label)
      .join('、');
    throw new Error(`前置依赖不满足：${failedLabels}。请按上方提示安装/切换版本，或先运行 node docker/scripts/dev-env.mjs check 查看完整体检结果。`);
  }
}

/**
 * 运行独立的前置环境体检（工具链版本、仓库路径、后端 JAR 状态与关键端口占用）。
 *
 * @returns {Promise<boolean>} 全部必需检查项通过返回 true，否则返回 false
 */
async function runEnvironmentCheck() {
  console.log('=== Lilishop 本地联调前置环境体检 ===\n');

  const requiredPaths = [
    { label: 'docker 仓库', target: dockerDir },
    { label: 'lilishop 后端根 pom.xml', target: path.join(backendDir, 'pom.xml') },
    { label: 'buyer-api 模块', target: path.join(backendDir, 'buyer-api', 'pom.xml') },
    { label: 'manager-api 模块', target: path.join(backendDir, 'manager-api', 'pom.xml') },
    { label: 'im-api 模块', target: path.join(backendDir, 'im-api', 'pom.xml') },
    { label: 'lilishop-ui 前端目录', target: uiDir },
  ];

  console.log('1. 工作区仓库检查');
  let workspaceOk = true;
  for (const entry of requiredPaths) {
    const exists = fs.existsSync(entry.target);
    if (!exists) {
      workspaceOk = false;
    }
    console.log(`${exists ? '[PASS]' : '[FAIL]'} ${entry.label}: ${entry.target}`);
  }

  const config = fs.existsSync(configPath)
    ? buildRuntimeConfig(JSON.parse(fs.readFileSync(configPath, 'utf8')))
    : buildRuntimeConfig();
  let uniappOk = true;
  try {
    const uniappDecision = resolveUniappServiceDecision({
      uniappDir,
      port: parseUrlPort(config.uniappH5Url),
      withUniapp: flags.has('--with-uniapp'),
      skipUniapp: flags.has('--skip-uniapp'),
      isWindows: isWindows(),
    });
    if (uniappDecision.enabled) {
      console.log(`[PASS] 可选服务 uniapp-h5: 已就绪 (mode=${uniappDecision.launch.mode})`);
    } else {
      console.log(`[SKIP] 可选服务 uniapp-h5: ${uniappDecision.reason}`);
    }
  } catch (error) {
    uniappOk = false;
    console.log(`[FAIL] 可选服务 uniapp-h5: ${error.message}`);
  }

  console.log('\n2. 工具链版本检查');
  const report = checkPrerequisites({
    skipDocker: flags.has('--skip-docker'),
    skipBuild: flags.has('--skip-build'),
    usePnpm: frontendPkgManager.manager === 'pnpm',
    checkDockerDaemon: true,
    probe: probeCommand,
  });
  console.log(formatPrerequisiteReport(report));

  console.log('\n3. 后端打包产物与关键端口状态（参考信息）');
  let jarsOk = true;
  for (const moduleName of ['buyer-api', 'manager-api', 'im-api']) {
    try {
      const jarPath = resolveBackendJarPath(backendDir, moduleName);
      console.log(`[PASS] ${moduleName} JAR: ${path.basename(jarPath)}`);
    } catch {
      if (flags.has('--skip-build')) {
        jarsOk = false;
        console.log(`[FAIL] ${moduleName} JAR: 尚未打包（传入 --skip-build 时必须先执行 mvn package）`);
      } else {
        console.log(`[WARN] ${moduleName} JAR: 尚未打包（首次 start 将自动执行 mvn clean package -DskipTests）`);
      }
    }
  }

  const portChecks = [
    { label: 'MySQL', port: 3306 },
    { label: 'Redis', port: 6379 },
    { label: 'buyer-api', port: parseUrlPort(config.buyerApiUrl) },
    { label: 'manager-api', port: parseUrlPort(config.managerApiUrl) },
    { label: 'im-api', port: parseUrlPort(config.imApiUrl) },
    { label: 'buyer PC', port: parseUrlPort(config.buyerPcUrl) },
    { label: 'seller', port: parseUrlPort(config.sellerUrl) },
    { label: 'manager', port: parseUrlPort(config.managerUrl) },
    { label: 'im web', port: parseUrlPort(config.imWebUrl) },
  ];
  const statuses = await Promise.all(
    portChecks.map(async (item) => ({ ...item, listening: await isPortListening(item.port) })),
  );
  for (const item of statuses) {
    const state = item.listening ? '已监听' : '空闲';
    console.log(`[INFO] 端口 ${item.port} (${item.label}): ${state}`);
  }

  const overallOk = workspaceOk && uniappOk && report.ok && jarsOk;
  console.log(`\n体检结论：${overallOk ? 'PASS（满足本地联调前置条件）' : 'FAIL（存在阻塞项，请按上方提示处理）'}`);
  return overallOk;
}

/**
 * 输出 dev-env.mjs 的命令行用法与可选开关说明。
 */
function printHelp() {
  console.log(`用法：node docker/scripts/dev-env.mjs <command> [options]

命令：
  start     校验环境、按需启动中间件/构建后端并拉起全端本地联调服务（默认）
  check     仅运行前置环境体检（JDK 21 / Maven / Node / pnpm / Docker / 仓库与端口）
  status    查看已生成配置及当前托管的本地服务进程
  stop      停止当前托管的本地联调服务
  config    交互式重新配置本地访问地址与端口
  help      显示此帮助信息

常用选项：
  --skip-docker   跳过 Docker / Compose 检查与中间件启动（使用外部 MySQL/Redis 时）
  --skip-build    跳过 Maven 检查与后端打包（已提前打包 JAR 时）
  --skip-install  跳过前端依赖安装
  --skip-uniapp   跳过可选服务 uniapp-h5
  --with-uniapp   强制要求启动 uniapp-h5（不可用时直接报错）
  --reconfigure   重新交互配置端口与访问地址
  --defaults      非交互使用默认配置（同 --yes）
  --dry-run       仅校验并生成本地配置文件，不启动服务`);
}

async function loadOrPromptConfig(forcePrompt = false) {
  if (!forcePrompt && fs.existsSync(configPath)) {
    return buildRuntimeConfig(JSON.parse(fs.readFileSync(configPath, 'utf8')));
  }

  if (flags.has('--yes') || flags.has('--defaults')) {
    const config = buildRuntimeConfig();
    fs.writeFileSync(configPath, JSON.stringify(config, null, 2));
    return config;
  }

  const rl = readline.createInterface({ input, output });
  try {
    const host = await ask(rl, '本机对外访问 IP/域名', '127.0.0.1');
    const defaults = buildRuntimeConfig({ host });
    const buyerApiUrl = await ask(rl, '买家端 API 地址', defaults.buyerApiUrl);
    const managerApiUrl = await ask(rl, '管理端/商家端 API 地址', defaults.managerApiUrl);
    const imApiUrl = await ask(rl, 'IM API 地址', defaults.imApiUrl);
    const defaultImWsUrl = buildRuntimeConfig({ host, imApiUrl }).imWsUrl;
    const answers = {
      host,
      buyerApiUrl,
      managerApiUrl,
      imApiUrl,
      buyerPcUrl: await ask(rl, '买家 PC 地址', defaults.buyerPcUrl),
      uniappH5Url: await ask(rl, 'uniapp H5 地址', defaults.uniappH5Url),
      sellerUrl: await ask(rl, '商家端地址', defaults.sellerUrl),
      managerUrl: await ask(rl, '运营端地址', defaults.managerUrl),
      imWebUrl: await ask(rl, 'IM Web 地址', defaults.imWebUrl),
      imWsUrl: await ask(rl, 'IM WebSocket 地址', defaultImWsUrl),
    };
    const config = buildRuntimeConfig(answers);
    fs.writeFileSync(configPath, JSON.stringify(config, null, 2));
    return config;
  } finally {
    rl.close();
  }
}

async function ask(rl, label, defaultValue) {
  const answer = await rl.question(`${label} [${defaultValue}]: `);
  return answer.trim() || defaultValue;
}

async function writeLocalConfig(config) {
  fs.writeFileSync(backendOverridePath, renderBackendOverride());
  fs.writeFileSync(
    path.join(uiDir, 'buyer', 'public', 'config.local.js'),
    renderPcConfig({ ...config, prefix: '' }),
  );
  fs.writeFileSync(
    path.join(uiDir, 'seller', 'public', 'config.local.js'),
    renderPcConfig({ ...config, prefix: '/store' }),
  );
  fs.writeFileSync(
    path.join(uiDir, 'manager', 'public', 'config.local.js'),
    renderPcConfig({ ...config, prefix: '/manager' }),
  );
  fs.writeFileSync(path.join(uiDir, 'im', '.env.development.local'), renderImEnv(config));
  if (fs.existsSync(uniappDir)) {
    fs.writeFileSync(path.join(uniappDir, '.env.development.local'), renderUniappEnv(config));
  }
}

function waitForMiddleware() {
  return Promise.all([
    waitForPort(3306),
    waitForPort(6379),
  ]);
}

function installDependencies(activeServices) {
  let uiWorkspaceInstalled = false;
  for (const service of activeServices.filter((item) => item.install)) {
    if (service.install === 'ui-workspace' && frontendPkgManager.workspaceRootInstall) {
      if (uiWorkspaceInstalled) {
        continue;
      }
      const rootModules = path.join(uiDir, 'node_modules');
      const serviceModules = path.join(service.cwd, 'node_modules');
      if (fs.existsSync(rootModules) && fs.existsSync(serviceModules)) {
        continue;
      }
      runChecked(frontendPkgManager.command, frontendPkgManager.installArgs, uiDir);
      uiWorkspaceInstalled = true;
      continue;
    }

    if (fs.existsSync(path.join(service.cwd, 'node_modules'))) {
      continue;
    }
    runChecked(packageManagerCommand(), packageManagerInstallArgs(service.cwd), service.cwd);
  }
}

function buildBackend() {
  runChecked('mvn', ['clean', 'package', '-DskipTests'], backendDir);
}

function startServices(config, activeServices) {
  const pids = {};
  for (const service of activeServices) {
    const commandName = typeof service.command === 'function' ? service.command(config) : service.command;
    const logPath = path.join(logsDir, `${service.name}.log`);
    const logFd = fs.openSync(logPath, 'a');
    const child = spawn(commandName, service.args(config), {
      cwd: service.cwd,
      detached: true,
      shell: isWindows(),
      stdio: ['ignore', logFd, logFd],
      env: { ...process.env, ...(service.env ? service.env(config) : {}) },
    });
    child.unref();
    pids[service.name] = { pid: child.pid, log: logPath, port: service.port(config) };
    fs.closeSync(logFd);
  }
  fs.writeFileSync(pidPath, JSON.stringify(pids, null, 2));
}

async function waitForServices(config, activeServices) {
  for (const service of activeServices) {
    const port = service.port(config);
    process.stdout.write(`等待 ${service.name} ${port} ... `);
    await waitForPort(port);
    process.stdout.write('OK\n');
  }
}

async function stopServices({ quiet = false } = {}) {
  if (!fs.existsSync(pidPath)) {
    if (!quiet) {
      console.log('没有发现正在管理的本地服务。');
    }
    return;
  }

  const pids = JSON.parse(fs.readFileSync(pidPath, 'utf8'));
  for (const [name, meta] of Object.entries(pids)) {
    try {
      killProcessTree(meta.pid);
      if (!quiet) {
        console.log(`已停止 ${name} (${meta.pid})`);
      }
    } catch (error) {
      if (!quiet) {
        console.log(`停止 ${name} (${meta.pid}) 失败：${error.message}`);
      }
    }
  }
  fs.rmSync(pidPath, { force: true });
}

function killProcessTree(pid) {
  if (isWindows()) {
    spawnSync('taskkill', ['/PID', String(pid), '/T', '/F'], { stdio: 'ignore' });
    return;
  }

  try {
    process.kill(-pid, 'SIGTERM');
  } catch {
    process.kill(pid, 'SIGTERM');
  }
}

function printStatus() {
  if (!fs.existsSync(configPath)) {
    console.log('尚未生成本地配置。运行 start-dev 或 node docker/scripts/dev-env.mjs config。');
    return;
  }

  const config = buildRuntimeConfig(JSON.parse(fs.readFileSync(configPath, 'utf8')));
  printUrls(config);

  if (!fs.existsSync(pidPath)) {
    console.log('本地服务未由脚本启动。');
    return;
  }

  const pids = JSON.parse(fs.readFileSync(pidPath, 'utf8'));
  console.log('进程：');
  for (const [name, meta] of Object.entries(pids)) {
    console.log(`- ${name}: pid=${meta.pid}, port=${meta.port}, log=${meta.log}`);
  }
}

function printUrls(config, uniappDecision = null) {
  console.log('\n本地访问地址：');
  console.log(`- 买家 API (buyer-api): ${config.buyerApiUrl}`);
  console.log(`- 管理端 API (manager-api): ${config.managerApiUrl}`);
  console.log(`- IM API (im-api): ${config.imApiUrl}`);
  console.log(`- 买家 PC: ${config.buyerPcUrl}`);
  if (uniappDecision && !uniappDecision.enabled) {
    console.log(`- uniapp H5: ${config.uniappH5Url}（可选服务，本次未自动启动）`);
  } else {
    console.log(`- uniapp H5: ${config.uniappH5Url}`);
  }
  console.log(`- 商家端: ${config.sellerUrl}`);
  console.log(`- 运营端: ${config.managerUrl}`);
  console.log(`- IM Web: ${config.imWebUrl}`);
  console.log(`- IM WebSocket: ${config.imWsUrl}`);
  console.log(`\n日志目录：${logsDir}`);
}

function runChecked(commandName, commandArgs, cwd) {
  console.log(`\n$ ${commandName} ${commandArgs.join(' ')}`);
  const result = spawnSync(commandName, commandArgs, {
    cwd,
    stdio: 'inherit',
    shell: isWindows(),
    env: { ...process.env },
  });

  if (result.status !== 0) {
    throw new Error(`命令执行失败：${commandName} ${commandArgs.join(' ')}`);
  }
}

function webServeArgs(port, includeSeparator = true) {
  return [
    ...(includeSeparator ? ['--'] : []),
    '--host',
    '0.0.0.0',
    '--port',
    String(port),
  ];
}

function packageManagerCommand() {
  return isWindows() ? 'npm.cmd' : 'npm';
}

function packageManagerInstallArgs() {
  return ['install'];
}

function isWindows() {
  return os.platform() === 'win32';
}

main().catch((error) => {
  console.error(`\n启动失败：${error.message}`);
  process.exit(1);
});
