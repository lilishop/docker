-- 提现设置合规升级补丁：消除默认 1 元提现门槛并替换「我是提现说明」占位文案，满足微信小程序提现审核要求；作者 Bulbasaur；创建日期 2026-12-12。
-- 先选择目标数据库（如 lilishop 或 lilishop_123）再执行；仅调整默认占位值，保留实例已配置的 wechatAppId、type、apply、fee 及自定义规则，可安全重复执行。
SET NAMES utf8mb4;

-- 1. 当 withdrawRule 为空或仍为演示占位文案「我是提现说明」时，补齐完整的提现规则说明
UPDATE `li_setting`
SET
    `setting_value` = JSON_SET(
        `setting_value`,
        '$.withdrawRule',
        '1. 可提现额度：不设最低提现门槛，0.01 元起即可随时提现，单笔最高提现 9999 元，且不超过当前可用余额；\n2. 每日提现次数：每个用户每日最多可申请提现 5 次，单日累计限额以微信零钱/支付宝官方限额为准；\n3. 提现时间：支持全天 24 小时随时发起提现申请；\n4. 到账时间：提交申请后由平台审核处理，审核通过后自动转账至您的微信零钱/支付宝账户，通常实时到账，最迟 1~3 个工作日内到账；\n5. 手续费说明：平台提现免收手续费；\n6. 异常处理：如提现未通过审核或打款失败，冻结金额将自动原路退回账户余额；如有疑问请联系在线客服协助处理。'
    ),
    `update_by` = 'Bulbasaur',
    `update_time` = NOW()
WHERE `id` = 'WITHDRAWAL_SETTING'
  AND JSON_VALID(`setting_value`) = 1
  AND (
      JSON_UNQUOTE(JSON_EXTRACT(`setting_value`, '$.withdrawRule')) IS NULL
      OR TRIM(JSON_UNQUOTE(JSON_EXTRACT(`setting_value`, '$.withdrawRule'))) IN ('', 'null', '我是提现说明', '提现说明')
  );

-- 2. 当 minPrice 仍为默认 1 元门槛时，调整为 0（不设最低提现门槛），保留其余全部配置字段
UPDATE `li_setting`
SET
    `setting_value` = JSON_SET(`setting_value`, '$.minPrice', 0),
    `update_by` = 'Bulbasaur',
    `update_time` = NOW()
WHERE `id` = 'WITHDRAWAL_SETTING'
  AND JSON_VALID(`setting_value`) = 1
  AND CAST(JSON_UNQUOTE(JSON_EXTRACT(`setting_value`, '$.minPrice')) AS DECIMAL(10, 2)) = 1.00;
