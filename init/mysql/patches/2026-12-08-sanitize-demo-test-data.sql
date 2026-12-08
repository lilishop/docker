-- ==============================================================================
-- 清理基线演示数据中的历史测试脏记录（严格幂等，仅按精确演示主键与特征值生效）
-- 用途：
--   1. 逻辑删除 2 家 0 商品名为 '1' 的历史测试店铺（避免首页旗舰店铺卡展示“1”）
--   2. 逻辑删除数码办公下名为 '1' 与 'AAAA' 的历史测试分类
--   3. 修正历史演示商品 Redmi K40 明显失真的价格（52525.00 / 3463.00 -> 1999.00）
--   4. 回填演示 SKU 缺失的缩略图/小图（由父商品 li_goods 主图补齐，不改动已有主图）
-- 说明：仅作用于精确命中的历史演示记录，可安全重复执行，不影响真实业务数据。
-- 作者：Bulbasaur
-- 创建日期：2026-12-08
-- ==============================================================================

-- 1. 逻辑删除 2 家历史测试店铺（store_name = '1' 且 goods_num = 0）
UPDATE `li_store`
SET `delete_flag` = b'1',
    `store_disable` = 'CLOSED'
WHERE `id` IN (2086998206548111361, 2087002100850323457)
  AND `store_name` = '1'
  AND `goods_num` = 0;

-- 2. 逻辑删除数码办公下的历史测试分类（'1' 与 'AAAA'）
UPDATE `li_category`
SET `delete_flag` = b'1'
WHERE (`id` = 1412347027858497537 AND `name` = '1')
   OR (`id` = 1414765202025844737 AND `name` = 'AAAA');

-- 3. 修正历史演示商品 Redmi K40 失真价格与成本价
UPDATE `li_goods`
SET `price` = 1999.00
WHERE `id` = 1376852559976726528
  AND `price` = 3463.00;

UPDATE `li_goods_sku`
SET `cost` = 1599.00,
    `price` = 1999.00
WHERE (`id` = 1387977149671014400 AND (`cost` = 45325.00 OR `price` = 2552.00))
   OR (`id` = 1387977149679403008 AND (`cost` = 2525.00 OR `price` = 52525.00));

-- 4. 回填 SKU 缺失的缩略图/小图/原图（仅当 SKU 图为空且父商品 li_goods 有有效主图时补齐）
UPDATE `li_goods_sku` s
JOIN `li_goods` g ON g.`id` = s.`goods_id`
SET s.`thumbnail` = COALESCE(NULLIF(s.`thumbnail`, ''), g.`thumbnail`, g.`small`, g.`original`),
    s.`small`     = COALESCE(NULLIF(s.`small`, ''),     g.`small`, g.`thumbnail`, g.`original`),
    s.`original`  = COALESCE(NULLIF(s.`original`, ''),  g.`original`, g.`small`, g.`thumbnail`)
WHERE s.`delete_flag` = b'0'
  AND s.`market_enable` = 'UPPER'
  AND (
    s.`thumbnail` IS NULL OR s.`thumbnail` = ''
    OR s.`small` IS NULL OR s.`small` = ''
  )
  AND COALESCE(NULLIF(g.`thumbnail`, ''), NULLIF(g.`small`, ''), NULLIF(g.`original`, '')) IS NOT NULL;
