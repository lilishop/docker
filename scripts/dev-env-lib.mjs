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

export function renderUniappEnv(config) {
  const buyerApi = config.buyerApiUrl || config.apiBaseUrl;

  return [
    'NODE_ENV=development',
    `VUE_APP_API_BASE_URL=${buyerApi}`,
    `VUE_APP_WAP_URL=${config.uniappH5Url}`,
    `VUE_APP_IM_WEB_URL=${config.imWebUrl}`,
    `VUE_APP_IM_WS_URL=${config.imWsUrl}`,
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
