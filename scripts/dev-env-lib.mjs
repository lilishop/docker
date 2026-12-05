import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';

export function normalizeBaseUrl(value) {
  return String(value || '').trim().replace(/\/+$/, '');
}

export function buildRuntimeConfig(input = {}) {
  const host = input.host || '127.0.0.1';
  const apiBaseUrl = normalizeBaseUrl(input.apiBaseUrl || `http://${host}:8080`);
  const buyerApiUrl = normalizeBaseUrl(input.buyerApiUrl || `http://${host}:8888`);
  const managerApiUrl = normalizeBaseUrl(input.managerApiUrl || `http://${host}:8887`);
  const imApiUrl = normalizeBaseUrl(input.imApiUrl || `http://${host}:8885`);
  const wsProtocol = imApiUrl.startsWith('https://') ? 'wss' : 'ws';
  const imApiHost = imApiUrl.replace(/^https?:\/\//, '');

  return {
    host,
    apiBaseUrl,
    buyerApiUrl,
    managerApiUrl,
    imApiUrl,
    buyerPcUrl: normalizeBaseUrl(input.buyerPcUrl || `http://${host}:10000`),
    uniappH5Url: normalizeBaseUrl(input.uniappH5Url || `http://${host}:10001`),
    sellerUrl: normalizeBaseUrl(input.sellerUrl || `http://${host}:10002`),
    managerUrl: normalizeBaseUrl(input.managerUrl || `http://${host}:10003`),
    imWebUrl: normalizeBaseUrl(input.imWebUrl || `http://${host}:8000`),
    imWsUrl: normalizeBaseUrl(input.imWsUrl || `${wsProtocol}://${imApiHost}/lili/webSocket`),
  };
}

export function renderPcConfig({ apiBaseUrl, buyerApiUrl, managerApiUrl, buyerPcUrl, uniappH5Url, prefix = '' }) {
  const prefixLine = prefix ? `,\n  PREFIX: ${JSON.stringify(prefix)}` : '';
  const buyerBase = JSON.stringify(normalizeBaseUrl(buyerApiUrl || apiBaseUrl));
  const managerBase = JSON.stringify(normalizeBaseUrl(managerApiUrl || apiBaseUrl));

  return `var BASE = {
  API_DEV: {
    common: ${buyerBase},
    buyer: ${buyerBase},
    seller: ${managerBase},
    manager: ${managerBase}
  },
  API_PROD: {
    common: ${buyerBase},
    buyer: ${buyerBase},
    seller: ${managerBase},
    manager: ${managerBase}
  },
  PC_URL: ${JSON.stringify(normalizeBaseUrl(buyerPcUrl))},
  WAP_URL: ${JSON.stringify(normalizeBaseUrl(uniappH5Url))}${prefixLine}
};
`;
}

export function renderImEnv(config) {
  const imApi = config.imApiUrl || config.apiBaseUrl;
  const buyerApi = config.buyerApiUrl || config.apiBaseUrl;
  const managerApi = config.managerApiUrl || config.apiBaseUrl;

  return [
    'NODE_ENV=development',
    'VUE_APP_PREVIEW=false',
    `VUE_APP_API_BASE_URL=${imApi}`,
    `VUE_APP_WEB_SOCKET_URL=${config.imWsUrl}`,
    `VUE_APP_COMMON=${imApi}`,
    `VUE_APP_BUYER=${buyerApi}`,
    `VUE_APP_SELLER=${managerApi}`,
    'VUE_APP_WEBSITE_NAME="LiLi IM"',
    `VUE_APP_PC_URL=${config.buyerPcUrl}/`,
    `VUE_APP_PC_STORE=${config.sellerUrl}/`,
    '',
  ].join('\n');
}

/**
 * 生成 lilishop-uniapp 本地联调的 .env.development.local 内容。
 * 同时输出新版 VITE_*（供 config/api.js 与 config/config.js 读取）与旧版 VUE_APP_*（保持向后兼容）。
 *
 * @param {ReturnType<typeof buildRuntimeConfig>} config 本地运行时配置
 * @returns {string} 环境变量文件内容
 */
export function renderUniappEnv(config) {
  const buyerApi = normalizeBaseUrl(config.buyerApiUrl || config.apiBaseUrl);
  const storeApi = normalizeBaseUrl(config.managerApiUrl || config.apiBaseUrl);
  const imApi = normalizeBaseUrl(config.imApiUrl || config.apiBaseUrl);
  const imWeb = normalizeBaseUrl(config.imWebUrl);
  const imWs = normalizeBaseUrl(config.imWsUrl);
  const wapUrl = normalizeBaseUrl(config.uniappH5Url);

  return [
    'NODE_ENV=development',
    `VITE_BUYER_API_URL=${buyerApi}`,
    `VITE_STORE_API_URL=${storeApi}`,
    `VITE_IM_API_URL=${imApi}`,
    `VITE_IM_WEB_SRC=${imWeb}`,
    `VITE_IM_WS_URL=${imWs}`,
    `VUE_APP_API_BASE_URL=${buyerApi}`,
    `VUE_APP_WAP_URL=${wapUrl}`,
    `VUE_APP_IM_WEB_URL=${imWeb}`,
    `VUE_APP_IM_WS_URL=${imWs}`,
    '',
  ].join('\n');
}

export function renderBackendOverride() {
  return `spring:
  data:
    redis:
      host: 127.0.0.1
      port: 6379
      password: lilishop
  datasource:
    url: jdbc:mysql://127.0.0.1:3306/lilishop?useUnicode=true&characterEncoding=utf-8&useSSL=false&rewriteBatchedStatements=true&allowPublicKeyRetrieval=true&serverTimezone=Asia/Shanghai
    username: root
    password: lilishop
`;
}

export function parseUrlPort(urlValue) {
  const url = new URL(urlValue);
  return Number(url.port || (url.protocol === 'https:' ? 443 : 80));
}

/**
 * 动态定位后端模块 target 目录下的可执行 Spring Boot JAR（兼容任意版本号并跳过 original/sources/javadoc/plain 包）。
 *
 * @param {string} backendDir 后端工程根目录
 * @param {string} moduleName 模块名（如 buyer-api、manager-api、im-api）
 * @returns {string} 可执行 JAR 绝对路径
 */
export function resolveBackendJarPath(backendDir, moduleName) {
  const targetDir = path.join(backendDir, moduleName, 'target');
  if (!fs.existsSync(targetDir)) {
    throw new Error(`未找到后端打包目录：${targetDir}，请先构建 ${moduleName}`);
  }

  const excludedSuffixes = ['-sources.jar', '-javadoc.jar', '-tests.jar', '-plain.jar'];
  const candidates = fs.readdirSync(targetDir)
    .filter((name) => {
      if (!name.endsWith('.jar')) {
        return false;
      }
      if (excludedSuffixes.some((suffix) => name.endsWith(suffix))) {
        return false;
      }
      return name === `${moduleName}.jar` || name.startsWith(`${moduleName}-`);
    })
    .map((name) => {
      const fullPath = path.join(targetDir, name);
      const stat = fs.statSync(fullPath);
      return { name, fullPath, mtimeMs: stat.mtimeMs, isFile: stat.isFile() };
    })
    .filter((entry) => entry.isFile)
    .sort((a, b) => b.mtimeMs - a.mtimeMs || b.name.localeCompare(a.name));

  if (candidates.length === 0) {
    throw new Error(`在 ${targetDir} 中未找到可执行 JAR（期望匹配 ${moduleName}-*.jar）`);
  }
  return candidates[0].fullPath;
}

/**
 * 解析 lilishop-uniapp H5 本地联调的纯 CLI Vite 启动方式，替代已移除的 vue-cli-service uni-serve。
 * 按优先级依次探测：
 * 1) package.json 中的 dev:h5 脚本（标准 @dcloudio/vite-plugin-uni CLI 工程）；
 * 2) 本地 node_modules/.bin/uni 可执行命令；
 * 3) 环境变量 UNI_HBUILDERX_PLUGINS 指向的 HBuilderX uniapp-cli-vite 插件。
 * 若均不可用则返回 runnable: false，由调用方按可选服务降级跳过或显式报错。
 *
 * @param {string} uniappDir lilishop-uniapp 工程根目录
 * @param {number|string} port H5 监听端口
 * @param {{ isWindows?: boolean, env?: NodeJS.ProcessEnv, nodeExecPath?: string }} [options] 运行环境选项
 * @returns {{ runnable: boolean, mode: string, install?: boolean, command?: string, args?: string[], env?: Record<string, string>, reason?: string }}
 */
export function resolveUniappH5Launch(
  uniappDir,
  port,
  { isWindows = os.platform() === 'win32', env = process.env, nodeExecPath = process.execPath } = {},
) {
  if (!uniappDir || !fs.existsSync(uniappDir)) {
    return {
      runnable: false,
      mode: 'missing',
      reason: `未检测到目录 ${uniappDir || 'lilishop-uniapp'}`,
    };
  }

  const pkgPath = path.join(uniappDir, 'package.json');
  if (fs.existsSync(pkgPath)) {
    try {
      const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
      const devH5Script = pkg?.scripts?.['dev:h5'];
      if (typeof devH5Script === 'string' && devH5Script.trim()) {
        return {
          runnable: true,
          mode: 'npm-script',
          install: true,
          command: isWindows ? 'npm.cmd' : 'npm',
          args: ['run', 'dev:h5', '--', '--host', '0.0.0.0', '--port', String(port)],
          env: {
            NODE_ENV: 'development',
            UNI_PLATFORM: 'h5',
          },
        };
      }
    } catch {
      // package.json 无法解析时回退到二进制与插件探测
    }
  }

  const localUniBin = path.join(uniappDir, 'node_modules', '.bin', isWindows ? 'uni.cmd' : 'uni');
  if (fs.existsSync(localUniBin)) {
    return {
      runnable: true,
      mode: 'local-uni-cli',
      install: true,
      command: localUniBin,
      args: ['--host', '0.0.0.0', '--port', String(port)],
      env: {
        NODE_ENV: 'development',
        UNI_INPUT_DIR: '.',
        UNI_OUTPUT_DIR: 'unpackage/dist/dev/h5',
        UNI_PLATFORM: 'h5',
      },
    };
  }

  const hbuilderPlugins = String(env?.UNI_HBUILDERX_PLUGINS || '').trim();
  if (hbuilderPlugins) {
    const hbuilderCliContext = path.join(hbuilderPlugins, 'uniapp-cli-vite');
    const hbuilderUniEntry = path.join(
      hbuilderCliContext,
      'node_modules',
      '@dcloudio',
      'vite-plugin-uni',
      'bin',
      'uni.js',
    );
    if (fs.existsSync(hbuilderUniEntry)) {
      return {
        runnable: true,
        mode: 'hbuilderx-vite',
        install: true,
        command: nodeExecPath,
        args: [hbuilderUniEntry, '--host', '0.0.0.0', '--port', String(port)],
        env: {
          NODE_ENV: 'development',
          UNI_CLI_CONTEXT: hbuilderCliContext,
          UNI_HBUILDERX_PLUGINS: hbuilderPlugins,
          UNI_INPUT_DIR: uniappDir,
          UNI_OUTPUT_DIR: path.join(uniappDir, 'unpackage', 'dist', 'dev', 'h5'),
          UNI_PLATFORM: 'h5',
        },
      };
    }
  }

  return {
    runnable: false,
    mode: 'unsupported',
    reason: 'lilishop-uniapp 尚未配置 dev:h5 脚本，且未检测到本地 uni CLI 或 UNI_HBUILDERX_PLUGINS',
  };
}

/**
 * 结合命令行参数（--with-uniapp / --skip-uniapp）与环境探测结果，决定本次是否启动可选服务 uniapp-h5。
 *
 * @param {{ uniappDir: string, port: number|string, withUniapp?: boolean, skipUniapp?: boolean, isWindows?: boolean, env?: NodeJS.ProcessEnv, nodeExecPath?: string }} options 判定参数
 * @returns {{ enabled: boolean, launch: ReturnType<typeof resolveUniappH5Launch> | null, reason?: string }}
 */
export function resolveUniappServiceDecision({
  uniappDir,
  port,
  withUniapp = false,
  skipUniapp = false,
  isWindows = os.platform() === 'win32',
  env = process.env,
  nodeExecPath = process.execPath,
}) {
  if (withUniapp && skipUniapp) {
    throw new Error('--with-uniapp 与 --skip-uniapp 不能同时使用');
  }

  if (skipUniapp) {
    return {
      enabled: false,
      launch: null,
      reason: '已通过 --skip-uniapp 跳过',
    };
  }

  const launch = resolveUniappH5Launch(uniappDir, port, { isWindows, env, nodeExecPath });
  if (launch.runnable) {
    return {
      enabled: true,
      launch,
    };
  }

  if (withUniapp) {
    throw new Error(
      `无法启动 uniapp-h5：${launch.reason}。请使用 HBuilderX 运行、设置 UNI_HBUILDERX_PLUGINS 环境变量，或在 lilishop-uniapp 中接入 @dcloudio/vite-plugin-uni 并配置 dev:h5 脚本。`,
    );
  }

  return {
    enabled: false,
    launch,
    reason: launch.reason,
  };
}

export function waitForPort(port, host = '127.0.0.1', timeoutMs = 120000) {
  const started = Date.now();

  return new Promise((resolve, reject) => {
    const tryConnect = () => {
      const socket = net.connect({ port, host });
      socket.setTimeout(2000);
      socket.once('connect', () => {
        socket.destroy();
        resolve();
      });
      socket.once('timeout', () => socket.destroy());
      socket.once('error', () => {});
      socket.once('close', () => {
        if (Date.now() - started >= timeoutMs) {
          reject(new Error(`等待端口 ${host}:${port} 超时`));
          return;
        }
        setTimeout(tryConnect, 1000);
      });
    };
    tryConnect();
  });
}

/**
 * 快速探测单个 TCP 端口当前是否已被监听（用于环境体检提示端口占用，不抛异常）。
 *
 * @param {number} port 目标端口号
 * @param {string} [host='127.0.0.1'] 目标主机
 * @param {number} [timeoutMs=400] 单次探测超时毫秒数
 * @returns {Promise<boolean>} 端口已在监听返回 true，否则返回 false
 */
export function isPortListening(port, host = '127.0.0.1', timeoutMs = 400) {
  return new Promise((resolve) => {
    let settled = false;
    const finish = (value) => {
      if (!settled) {
        settled = true;
        resolve(value);
      }
    };
    const socket = net.connect({ port, host });
    socket.setTimeout(timeoutMs);
    socket.once('connect', () => {
      socket.destroy();
      finish(true);
    });
    socket.once('timeout', () => {
      socket.destroy();
      finish(false);
    });
    socket.once('error', () => {
      socket.destroy();
      finish(false);
    });
  });
}

/**
 * 从命令行版本输出中解析标准三段语义化版本号（如 v22.14.0、3.9.9、24.0.7）。
 *
 * @param {string} text 命令输出的原始文本
 * @returns {{ major: number, minor: number, patch: number, raw: string } | null} 解析结果；未匹配时返回 null
 */
export function parseSemver(text) {
  const match = String(text || '').match(/v?(\d+)\.(\d+)(?:\.(\d+))?/);
  if (!match) {
    return null;
  }
  const major = Number(match[1]);
  const minor = Number(match[2]);
  const patch = Number(match[3] || 0);
  const raw = match[3] !== undefined ? `${major}.${minor}.${patch}` : `${major}.${minor}`;
  return { major, minor, patch, raw };
}

/**
 * 比较两个语义化版本对象的大小。
 *
 * @param {{ major: number, minor: number, patch: number }} a 版本 A
 * @param {{ major: number, minor: number, patch: number }} b 版本 B
 * @returns {number} a > b 返回 1，a < b 返回 -1，相等返回 0
 */
export function compareSemver(a, b) {
  for (const key of ['major', 'minor', 'patch']) {
    const diff = (a?.[key] || 0) - (b?.[key] || 0);
    if (diff !== 0) {
      return diff > 0 ? 1 : -1;
    }
  }
  return 0;
}

/**
 * 解析 `java -version` 或 `java --version` 输出中的主版本号（兼容 JDK 8 的 1.8.x 写法与 JDK 9+ 现代写法）。
 *
 * @param {string} output Java 版本命令的标准输出与标准错误拼接文本
 * @returns {{ major: number, raw: string } | null} 解析出的主版本与原始版本串；未匹配时返回 null
 */
export function parseJavaVersion(output) {
  const text = String(output || '');
  const quoted = text.match(/version\s+"([^"]+)"/i);
  const candidate = quoted ? quoted[1] : text.match(/(?:openjdk|java)\s+(\d+(?:\.\d+)*(?:[_+-][^\s]+)?)/i)?.[1];
  if (!candidate) {
    return null;
  }
  const legacyMatch = candidate.match(/^1\.(\d+)/);
  if (legacyMatch) {
    return { major: Number(legacyMatch[1]), raw: candidate };
  }
  const modernMatch = candidate.match(/^(\d+)/);
  if (!modernMatch) {
    return null;
  }
  return { major: Number(modernMatch[1]), raw: candidate };
}

/**
 * 解析 `mvn -v` 输出中的 Maven 版本号以及 Maven 实际运行所绑定的 Java 主版本号。
 * 多 JDK 环境下可识别 PATH 与 JAVA_HOME 不一致导致的编译版本错配。
 *
 * @param {string} output `mvn -v` 的输出文本
 * @returns {{ maven: { major: number, minor: number, patch: number, raw: string } | null, java: { major: number, raw: string } | null }}
 */
export function parseMavenInfo(output) {
  const text = String(output || '');
  const mavenMatch = text.match(/Apache Maven\s+(\d+\.\d+(?:\.\d+)?)/i);
  const maven = mavenMatch ? parseSemver(mavenMatch[1]) : null;

  let java = null;
  const javaLineMatch = text.match(/Java version:\s*([^\s,]+)/i);
  if (javaLineMatch) {
    const raw = javaLineMatch[1];
    const legacy = raw.match(/^1\.(\d+)/);
    const modern = raw.match(/^(\d+)/);
    if (legacy) {
      java = { major: Number(legacy[1]), raw };
    } else if (modern) {
      java = { major: Number(modern[1]), raw };
    }
  }
  return { maven, java };
}

/**
 * 解析 `docker --version` 输出的版本号。
 *
 * @param {string} output `docker --version` 输出文本
 * @returns {{ major: number, minor: number, patch: number, raw: string } | null}
 */
export function parseDockerVersion(output) {
  const text = String(output || '');
  const match = text.match(/Docker version\s+v?(\d+\.\d+(?:\.\d+)?)/i);
  return parseSemver(match ? match[1] : text);
}

/**
 * 解析 `docker compose version` 输出的 Compose 插件版本号（用于区分 v2 插件与已废弃 v1）。
 *
 * @param {string} output `docker compose version` 输出文本
 * @returns {{ major: number, minor: number, patch: number, raw: string } | null}
 */
export function parseDockerComposeVersion(output) {
  const text = String(output || '');
  const match = text.match(/Docker Compose version\s+v?(\d+\.\d+(?:\.\d+)?)/i);
  return parseSemver(match ? match[1] : text);
}

/**
 * 根据前端工程根目录是否存在 pnpm-workspace.yaml 选择包管理器与安装/运行参数。
 * lilishop-ui 已采用 pnpm Workspaces（含 @lilishop/shared workspace:*），需在根目录执行 pnpm install。
 *
 * @param {string} uiDir lilishop-ui 根目录
 * @param {{ isWindows?: boolean }} [options] 运行平台选项
 * @returns {{ manager: 'pnpm' | 'npm', command: string, workspaceRootInstall: boolean, installArgs: string[], runArgs: (scriptName: string, extraArgs?: string[]) => string[] }}
 */
export function resolveFrontendPackageManager(uiDir, { isWindows = os.platform() === 'win32' } = {}) {
  const usePnpm = Boolean(uiDir && fs.existsSync(path.join(uiDir, 'pnpm-workspace.yaml')));
  if (usePnpm) {
    return {
      manager: 'pnpm',
      command: isWindows ? 'pnpm.cmd' : 'pnpm',
      workspaceRootInstall: true,
      installArgs: ['install'],
      // pnpm 9 会直接透传脚本参数；追加 `--` 反而会原样传给 Vite 导致后续 --host/--port 失效
      runArgs: (scriptName, extraArgs = []) => ['run', scriptName, ...extraArgs],
    };
  }
  return {
    manager: 'npm',
    command: isWindows ? 'npm.cmd' : 'npm',
    workspaceRootInstall: false,
    installArgs: ['install'],
    runArgs: (scriptName, extraArgs = []) => [
      'run',
      scriptName,
      ...(extraArgs.length > 0 ? ['--', ...extraArgs] : []),
    ],
  };
}

/**
 * 对本地联调所需的前置命令行工具与版本下限执行汇总检查（纯函数 + 可注入探测回调，便于单测）。
 *
 * 规则：
 * - Node.js >= 18.0.0（必填）
 * - pnpm >= 9.0.0（当 usePnpm=true 时必填，否则检查 npm）
 * - Java >= 21（必填，使用 `java -version` 兼容 JDK 8~21 输出）
 * - Maven >= 3.8.0 且其运行 Java >= 21（除非 skipBuild=true）
 * - Docker >= 20.10.0 与 Docker Compose v2 >= 2.0.0（除非 skipDocker=true）；Docker Daemon 离线记为 warn
 *
 * @param {{
 *   skipDocker?: boolean,
 *   skipBuild?: boolean,
 *   usePnpm?: boolean,
 *   checkDockerDaemon?: boolean,
 *   probe: (command: string, args: string[]) => { ok: boolean, stdout?: string, stderr?: string }
 * }} options 检查选项与探测函数
 * @returns {{ ok: boolean, items: Array<{ id: string, label: string, status: 'pass' | 'warn' | 'fail' | 'skip', required: string, version?: string, message: string, hint?: string }> }}
 */
export function checkPrerequisites({
  skipDocker = false,
  skipBuild = false,
  usePnpm = true,
  checkDockerDaemon = true,
  probe,
}) {
  const items = [];
  const combineOutput = (res) => `${res?.stdout || ''}\n${res?.stderr || ''}`.trim();

  // 1. Node.js >= 18
  const nodeRes = probe('node', ['-v']);
  if (!nodeRes.ok) {
    items.push({
      id: 'node',
      label: 'Node.js',
      status: 'fail',
      required: '>= 18.0.0',
      message: '未检测到 node 命令',
      hint: '请安装 Node.js 18+（推荐 20/22 LTS）并加入 PATH。',
    });
  } else {
    const ver = parseSemver(combineOutput(nodeRes));
    if (!ver) {
      items.push({
        id: 'node',
        label: 'Node.js',
        status: 'fail',
        required: '>= 18.0.0',
        message: `无法解析 Node.js 版本输出：${combineOutput(nodeRes) || '(空)'}`,
        hint: '请检查 node -v 输出是否正常，确认安装 Node.js 18+。',
      });
    } else if (compareSemver(ver, { major: 18, minor: 0, patch: 0 }) < 0) {
      items.push({
        id: 'node',
        label: 'Node.js',
        status: 'fail',
        required: '>= 18.0.0',
        version: ver.raw,
        message: `当前版本 ${ver.raw} 低于要求`,
        hint: '请升级至 Node.js 18+（推荐 20/22 LTS）。',
      });
    } else {
      items.push({
        id: 'node',
        label: 'Node.js',
        status: 'pass',
        required: '>= 18.0.0',
        version: ver.raw,
        message: `v${ver.raw}`,
      });
    }
  }

  // 2. pnpm >= 9（pnpm Workspaces 模式）或 npm（传统模式）
  if (usePnpm) {
    const pnpmRes = probe('pnpm', ['-v']);
    if (!pnpmRes.ok) {
      items.push({
        id: 'pnpm',
        label: 'pnpm',
        status: 'fail',
        required: '>= 9.0.0',
        message: '未检测到 pnpm 命令',
        hint: 'lilishop-ui 已使用 pnpm Workspaces（workspace:*），请执行 corepack enable && corepack prepare pnpm@9.11.0 --activate 或 npm i -g pnpm@9。',
      });
    } else {
      const ver = parseSemver(combineOutput(pnpmRes));
      if (!ver || compareSemver(ver, { major: 9, minor: 0, patch: 0 }) < 0) {
        items.push({
          id: 'pnpm',
          label: 'pnpm',
          status: 'fail',
          required: '>= 9.0.0',
          version: ver?.raw,
          message: ver ? `当前版本 ${ver.raw} 低于要求` : `无法解析 pnpm 版本：${combineOutput(pnpmRes) || '(空)'}`,
          hint: '请升级 pnpm 至 9+（推荐 pnpm@9.11.0）。',
        });
      } else {
        items.push({
          id: 'pnpm',
          label: 'pnpm',
          status: 'pass',
          required: '>= 9.0.0',
          version: ver.raw,
          message: `v${ver.raw}`,
        });
      }
    }
  } else {
    const npmRes = probe('npm', ['--version']);
    items.push(
      npmRes.ok
        ? {
            id: 'npm',
            label: 'npm',
            status: 'pass',
            required: '已安装',
            version: parseSemver(combineOutput(npmRes))?.raw,
            message: `v${parseSemver(combineOutput(npmRes))?.raw || combineOutput(npmRes)}`,
          }
        : {
            id: 'npm',
            label: 'npm',
            status: 'fail',
            required: '已安装',
            message: '未检测到 npm 命令',
            hint: '请安装 Node.js 18+（附带 npm）并加入 PATH。',
          },
    );
  }

  // 3. Java >= 21（使用 -version 兼容 JDK 8~21）
  const javaRes = probe('java', ['-version']);
  if (!javaRes.ok) {
    items.push({
      id: 'java',
      label: 'Java (JDK)',
      status: 'fail',
      required: '>= 21',
      message: '未检测到 java 命令',
      hint: '后端基于 Spring Boot 4 / Java 21，请安装 JDK 21 并将 JAVA_HOME/bin 加入 PATH。',
    });
  } else {
    const javaVer = parseJavaVersion(combineOutput(javaRes));
    if (!javaVer) {
      items.push({
        id: 'java',
        label: 'Java (JDK)',
        status: 'fail',
        required: '>= 21',
        message: `无法解析 java -version 输出`,
        hint: '请手动执行 java -version 确认已安装 JDK 21。',
      });
    } else if (javaVer.major < 21) {
      items.push({
        id: 'java',
        label: 'Java (JDK)',
        status: 'fail',
        required: '>= 21',
        version: javaVer.raw,
        message: `当前 Java 主版本为 ${javaVer.major}（${javaVer.raw}），低于 JDK 21`,
        hint: '请切换至 JDK 21（更新 JAVA_HOME 与 PATH）。',
      });
    } else {
      items.push({
        id: 'java',
        label: 'Java (JDK)',
        status: 'pass',
        required: '>= 21',
        version: javaVer.raw,
        message: `Java ${javaVer.major} (${javaVer.raw})`,
      });
    }
  }

  // 4. Maven >= 3.8（推荐 3.9+）且绑定 Java >= 21
  if (skipBuild) {
    items.push({
      id: 'maven',
      label: 'Maven',
      status: 'skip',
      required: '>= 3.8.0 (JDK 21)',
      message: '已通过 --skip-build 跳过',
    });
  } else {
    const mvnRes = probe('mvn', ['-v']);
    if (!mvnRes.ok) {
      items.push({
        id: 'maven',
        label: 'Maven',
        status: 'fail',
        required: '>= 3.8.0 (JDK 21)',
        message: '未检测到 mvn 命令',
        hint: '请安装 Apache Maven 3.8+（推荐 3.9+）并加入 PATH，或先打包后使用 --skip-build。',
      });
    } else {
      const info = parseMavenInfo(combineOutput(mvnRes));
      if (!info.maven) {
        items.push({
          id: 'maven',
          label: 'Maven',
          status: 'fail',
          required: '>= 3.8.0 (JDK 21)',
          message: '无法解析 mvn -v 输出中的版本号',
          hint: '请手动执行 mvn -v 检查 Maven 安装。',
        });
      } else if (compareSemver(info.maven, { major: 3, minor: 8, patch: 0 }) < 0) {
        items.push({
          id: 'maven',
          label: 'Maven',
          status: 'fail',
          required: '>= 3.8.0 (JDK 21)',
          version: info.maven.raw,
          message: `当前 Maven 版本 ${info.maven.raw} 低于 3.8.0`,
          hint: '请升级至 Apache Maven 3.9+。',
        });
      } else if (info.java && info.java.major < 21) {
        items.push({
          id: 'maven',
          label: 'Maven',
          status: 'fail',
          required: '>= 3.8.0 (JDK 21)',
          version: info.maven.raw,
          message: `Maven ${info.maven.raw} 当前使用的 Java 为 ${info.java.major}（${info.java.raw}），低于 JDK 21`,
          hint: '请将环境变量 JAVA_HOME 指向 JDK 21（Maven 优先读取 JAVA_HOME 而非 PATH 中的 java）。',
        });
      } else {
        const javaSuffix = info.java ? `，运行时 Java ${info.java.raw}` : '';
        items.push({
          id: 'maven',
          label: 'Maven',
          status: 'pass',
          required: '>= 3.8.0 (JDK 21)',
          version: info.maven.raw,
          message: `Apache Maven ${info.maven.raw}${javaSuffix}`,
        });
      }
    }
  }

  // 5. Docker >= 20.10 & Docker Compose v2 >= 2.0
  if (skipDocker) {
    items.push({
      id: 'docker',
      label: 'Docker',
      status: 'skip',
      required: '>= 20.10.0',
      message: '已通过 --skip-docker 跳过',
    });
    items.push({
      id: 'docker-compose',
      label: 'Docker Compose',
      status: 'skip',
      required: '>= 2.0.0',
      message: '已通过 --skip-docker 跳过',
    });
  } else {
    const dockerRes = probe('docker', ['--version']);
    let dockerCliOk = false;
    if (!dockerRes.ok) {
      items.push({
        id: 'docker',
        label: 'Docker',
        status: 'fail',
        required: '>= 20.10.0',
        message: '未检测到 docker 命令',
        hint: '请安装 Docker 20.10+（或已自行启动 MySQL 8 + Redis 7 时加 --skip-docker）。',
      });
    } else {
      const dockerVer = parseDockerVersion(combineOutput(dockerRes));
      if (!dockerVer || compareSemver(dockerVer, { major: 20, minor: 10, patch: 0 }) < 0) {
        items.push({
          id: 'docker',
          label: 'Docker',
          status: 'fail',
          required: '>= 20.10.0',
          version: dockerVer?.raw,
          message: dockerVer ? `当前版本 ${dockerVer.raw} 低于 20.10.0` : '无法解析 docker --version 输出',
          hint: '请升级 Docker 至 20.10+。',
        });
      } else {
        dockerCliOk = true;
        items.push({
          id: 'docker',
          label: 'Docker',
          status: 'pass',
          required: '>= 20.10.0',
          version: dockerVer.raw,
          message: `Docker ${dockerVer.raw}`,
        });
      }
    }

    const composeRes = probe('docker', ['compose', 'version']);
    if (!composeRes.ok) {
      items.push({
        id: 'docker-compose',
        label: 'Docker Compose',
        status: 'fail',
        required: '>= 2.0.0',
        message: '未检测到 docker compose v2 插件',
        hint: '请安装 Docker Compose v2 插件（docker compose version 应输出 v2.x），不要使用已废弃的 docker-compose v1。',
      });
    } else {
      const composeVer = parseDockerComposeVersion(combineOutput(composeRes));
      if (!composeVer || composeVer.major < 2) {
        items.push({
          id: 'docker-compose',
          label: 'Docker Compose',
          status: 'fail',
          required: '>= 2.0.0',
          version: composeVer?.raw,
          message: composeVer ? `当前版本 ${composeVer.raw} 低于 v2` : '无法解析 docker compose version 输出',
          hint: '请升级至 Docker Compose v2+。',
        });
      } else {
        items.push({
          id: 'docker-compose',
          label: 'Docker Compose',
          status: 'pass',
          required: '>= 2.0.0',
          version: composeVer.raw,
          message: `Docker Compose v${composeVer.raw}`,
        });
      }
    }

    if (dockerCliOk && checkDockerDaemon) {
      const infoRes = probe('docker', ['info', '--format', '{{.ServerVersion}}']);
      if (!infoRes.ok) {
        items.push({
          id: 'docker-daemon',
          label: 'Docker Daemon',
          status: 'warn',
          required: '运行中',
          message: 'Docker 守护进程未启动或当前用户无访问权限',
          hint: '启动中间件前请先启动 Docker Desktop / dockerd（若使用外部 MySQL/Redis 可加 --skip-docker）。',
        });
      } else {
        items.push({
          id: 'docker-daemon',
          label: 'Docker Daemon',
          status: 'pass',
          required: '运行中',
          version: combineOutput(infoRes) || undefined,
          message: `运行中${combineOutput(infoRes) ? ` (Server ${combineOutput(infoRes)})` : ''}`,
        });
      }
    }
  }

  return {
    ok: items.every((item) => item.status !== 'fail'),
    items,
  };
}

/**
 * 将前置检查结果格式化为适合终端展示的多行体检报告。
 *
 * @param {ReturnType<typeof checkPrerequisites>} report 前置检查结果对象
 * @returns {string} 格式化后的报告文本
 */
export function formatPrerequisiteReport(report) {
  const tagMap = {
    pass: '[PASS]',
    warn: '[WARN]',
    fail: '[FAIL]',
    skip: '[SKIP]',
  };
  const lines = [];
  for (const item of report.items) {
    const tag = tagMap[item.status] || '[INFO]';
    lines.push(`${tag} ${item.label} (要求 ${item.required}): ${item.message}`);
    if (item.hint && (item.status === 'fail' || item.status === 'warn')) {
      lines.push(`       -> ${item.hint}`);
    }
  }
  return lines.join('\n');
}
