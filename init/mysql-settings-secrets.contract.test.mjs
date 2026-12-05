/**
 * 校验初始化 SQL 中不包含真实云存储与微信三方密钥，且默认文件存储为 LOCAL。
 *
 * @author Bulbasaur
 * @since 2026-12-05
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const sql = readFileSync(new URL('./mysql/01_lilishop.sql', import.meta.url), 'utf8');

function extractSettingJson(settingId) {
  const rowPrefix = `INSERT INTO \`li_setting\` VALUES ('${settingId}',`;
  const row = sql.split(/\r?\n/).find((line) => line.startsWith(rowPrefix));
  assert.ok(row, `missing li_setting seed row for ${settingId}`);

  const match = row.match(/, '(\{.*\})'\);$/);
  assert.ok(match, `missing json payload in li_setting row for ${settingId}`);
  return JSON.parse(match[1].replace(/\\"/g, '"'));
}

test('OSS_SETTING defaults to LOCAL upload with empty cloud credentials', () => {
  const oss = extractSettingJson('OSS_SETTING');

  assert.equal(oss.type, 'LOCAL');
  assert.equal(oss.localFilePath, 'data/uploads');
  assert.equal(oss.localFileUrlPrefix, '/files');
  assert.equal(oss.aliyunOSSAccessKeyId, '');
  assert.equal(oss.aliyunOSSAccessKeySecret, '');
  assert.equal(oss.tencentCOSSecretId, '');
  assert.equal(oss.tencentCOSSecretKey, '');
  assert.equal(oss.huaweicloudOBSAccessKey, '');
  assert.equal(oss.huaweicloudOBSSecretKey, '');
  assert.equal(oss.m_accessKey, '');
  assert.equal(oss.m_secretKey, '');
});

test('WECHAT_CONNECT does not embed real WeChat appSecret in seed SQL', () => {
  const wechat = extractSettingJson('WECHAT_CONNECT');

  assert.ok(Array.isArray(wechat.wechatConnectSettingItems));
  for (const item of wechat.wechatConnectSettingItems) {
    assert.equal(item.appId, '');
    assert.equal(item.appSecret, '');
  }
});
