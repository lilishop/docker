-- 商品发布 > SPU编码（系统自动生成，只读展示）
-- 页面：lilishop-ui/seller/src/views/goods/goods-seller/goodsOperationSec.vue
-- 生成规则：P + yyyyMMddHHmmss + 2位随机数，见 cn.lili.modules.goods.util.GoodsCodeGenerator
-- 支持重复执行：仅当 li_goods 存在且尚未包含 spu_sn 列时添加。
SET @spu_sn_ddl = IF(
  EXISTS (
    SELECT 1 FROM information_schema.TABLES
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'li_goods'
  ) AND NOT EXISTS (
    SELECT 1 FROM information_schema.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'li_goods' AND COLUMN_NAME = 'spu_sn'
  ),
  'ALTER TABLE `li_goods` ADD COLUMN `spu_sn` varchar(64) NULL COMMENT ''SPU编码'' AFTER `goods_name`',
  'SELECT ''skip li_goods.spu_sn: already exists or base table missing'''
);
PREPARE spu_sn_stmt FROM @spu_sn_ddl;
EXECUTE spu_sn_stmt;
DEALLOCATE PREPARE spu_sn_stmt;
