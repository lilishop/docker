-- =============================================================================
-- lilishop 演示数据清理脚本（手动运维脚本，严禁放入 /docker-entrypoint-initdb.d）
-- 用途：在已初始化的库上手动执行，清空业务演示数据，保留系统底座与表结构
-- 使用前请先备份数据库！本脚本不会写死库名，请先选择目标数据库再执行。
--
-- 保留：
--   表结构全部保留
--   li_admin_user / li_setting / li_menu / li_store_menu / li_user_role
--   li_role / li_role_menu（即使当前为空也保留）
--   li_region（行政区划）
--   li_logistics / li_after_sale_reason / li_goods_unit
--   li_sensitive_words / li_custom_words
--   li_notice_message / li_notice_message_template
--   li_member_grade / li_member_level
--   li_article_category
--   li_sms_sign / li_sms_template
--   li_wechat_mp_message / li_wechat_message
--   li_app_version / li_timed_task
--
-- 清空：商品/类目/品牌/店铺/会员/订单/营销/统计等演示业务数据
-- 说明：通过 information_schema.TABLES 存在性检查后截断，兼容不同版本表集合；
--       TRUNCATE TABLE 为 DDL 会隐式提交，不承诺单事务整体回滚。
-- =============================================================================

SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

DELIMITER //
DROP PROCEDURE IF EXISTS `sp_lilishop_truncate_if_exists`//
CREATE PROCEDURE `sp_lilishop_truncate_if_exists`(IN p_table VARCHAR(64))
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.TABLES
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = p_table
  ) THEN
    SET @sql = CONCAT('TRUNCATE TABLE `', p_table, '`');
    PREPARE stmt FROM @sql;
    EXECUTE stmt;
    DEALLOCATE PREPARE stmt;
  END IF;
END//
DELIMITER ;

-- ---------- 售后 ----------
CALL `sp_lilishop_truncate_if_exists`('li_after_sale');
CALL `sp_lilishop_truncate_if_exists`('li_after_sale_log');

-- ---------- 文章（保留分类） ----------
CALL `sp_lilishop_truncate_if_exists`('li_article');

-- ---------- 类目 / 品牌 / 规格参数 ----------
CALL `sp_lilishop_truncate_if_exists`('li_brand');
CALL `sp_lilishop_truncate_if_exists`('li_category');
CALL `sp_lilishop_truncate_if_exists`('li_category_brand');
CALL `sp_lilishop_truncate_if_exists`('li_category_parameter');
CALL `sp_lilishop_truncate_if_exists`('li_category_parameter_group');
CALL `sp_lilishop_truncate_if_exists`('li_category_parameter_group_rel');
CALL `sp_lilishop_truncate_if_exists`('li_category_specification');
CALL `sp_lilishop_truncate_if_exists`('li_parameters');
CALL `sp_lilishop_truncate_if_exists`('li_specification');
CALL `sp_lilishop_truncate_if_exists`('li_spec_values');

-- ---------- 商品 ----------
CALL `sp_lilishop_truncate_if_exists`('li_goods');
CALL `sp_lilishop_truncate_if_exists`('li_goods_sku');
CALL `sp_lilishop_truncate_if_exists`('li_goods_gallery');
CALL `sp_lilishop_truncate_if_exists`('li_goods_params');
CALL `sp_lilishop_truncate_if_exists`('li_goods_collection');
CALL `sp_lilishop_truncate_if_exists`('li_goods_group');
CALL `sp_lilishop_truncate_if_exists`('li_goods_group_goods');
CALL `sp_lilishop_truncate_if_exists`('li_goods_tag');
CALL `sp_lilishop_truncate_if_exists`('li_goods_tag_scope');
CALL `sp_lilishop_truncate_if_exists`('li_goods_tag_stat');
CALL `sp_lilishop_truncate_if_exists`('li_goods_words');
CALL `sp_lilishop_truncate_if_exists`('li_draft_goods');
CALL `sp_lilishop_truncate_if_exists`('li_hot_words_history');

-- ---------- 店铺 / 店员 ----------
CALL `sp_lilishop_truncate_if_exists`('li_store');
CALL `sp_lilishop_truncate_if_exists`('li_store_detail');
CALL `sp_lilishop_truncate_if_exists`('li_store_address');
CALL `sp_lilishop_truncate_if_exists`('li_store_collection');
CALL `sp_lilishop_truncate_if_exists`('li_store_flow');
CALL `sp_lilishop_truncate_if_exists`('li_store_goods_label');
CALL `sp_lilishop_truncate_if_exists`('li_store_logistics');
CALL `sp_lilishop_truncate_if_exists`('li_store_message');
CALL `sp_lilishop_truncate_if_exists`('li_store_role');
CALL `sp_lilishop_truncate_if_exists`('li_store_menu_role');
CALL `sp_lilishop_truncate_if_exists`('li_store_department');
CALL `sp_lilishop_truncate_if_exists`('li_store_department_role');
CALL `sp_lilishop_truncate_if_exists`('li_store_data_report_form');
CALL `sp_lilishop_truncate_if_exists`('li_clerk');
CALL `sp_lilishop_truncate_if_exists`('li_clerk_role');
CALL `sp_lilishop_truncate_if_exists`('li_freight_template');
CALL `sp_lilishop_truncate_if_exists`('li_freight_template_child');

-- ---------- 会员 ----------
CALL `sp_lilishop_truncate_if_exists`('li_member');
CALL `sp_lilishop_truncate_if_exists`('li_member_address');
CALL `sp_lilishop_truncate_if_exists`('li_member_wallet');
CALL `sp_lilishop_truncate_if_exists`('li_member_benefit');
CALL `sp_lilishop_truncate_if_exists`('li_member_coupon');
CALL `sp_lilishop_truncate_if_exists`('li_member_coupon_sign');
CALL `sp_lilishop_truncate_if_exists`('li_member_evaluation');
CALL `sp_lilishop_truncate_if_exists`('li_member_experience_log');
CALL `sp_lilishop_truncate_if_exists`('li_member_grade_benefit_grant');
CALL `sp_lilishop_truncate_if_exists`('li_member_group');
CALL `sp_lilishop_truncate_if_exists`('li_member_group_user');
CALL `sp_lilishop_truncate_if_exists`('li_member_level_record');
CALL `sp_lilishop_truncate_if_exists`('li_member_message');
CALL `sp_lilishop_truncate_if_exists`('li_member_notice');
CALL `sp_lilishop_truncate_if_exists`('li_member_notice_log');
CALL `sp_lilishop_truncate_if_exists`('li_member_notice_senter');
CALL `sp_lilishop_truncate_if_exists`('li_member_points_history');
CALL `sp_lilishop_truncate_if_exists`('li_member_receipt');
CALL `sp_lilishop_truncate_if_exists`('li_member_share_buy_log');
CALL `sp_lilishop_truncate_if_exists`('li_member_share_code');
CALL `sp_lilishop_truncate_if_exists`('li_member_share_log');
CALL `sp_lilishop_truncate_if_exists`('li_member_share_register_log');
CALL `sp_lilishop_truncate_if_exists`('li_member_sign');
CALL `sp_lilishop_truncate_if_exists`('li_member_statistics_data');
CALL `sp_lilishop_truncate_if_exists`('li_member_withdraw_apply');
CALL `sp_lilishop_truncate_if_exists`('li_connect');
CALL `sp_lilishop_truncate_if_exists`('li_connect_config');
CALL `sp_lilishop_truncate_if_exists`('li_foot_print');

-- ---------- 订单 / 交易 / 财务 ----------
CALL `sp_lilishop_truncate_if_exists`('li_order');
CALL `sp_lilishop_truncate_if_exists`('li_order_item');
CALL `sp_lilishop_truncate_if_exists`('li_order_log');
CALL `sp_lilishop_truncate_if_exists`('li_order_package');
CALL `sp_lilishop_truncate_if_exists`('li_order_package_item');
CALL `sp_lilishop_truncate_if_exists`('li_order_complaint');
CALL `sp_lilishop_truncate_if_exists`('li_order_complaint_communication');
CALL `sp_lilishop_truncate_if_exists`('li_order_gift_card_record');
CALL `sp_lilishop_truncate_if_exists`('li_trade');
CALL `sp_lilishop_truncate_if_exists`('li_bill');
CALL `sp_lilishop_truncate_if_exists`('li_receipt');
CALL `sp_lilishop_truncate_if_exists`('li_recharge');
CALL `sp_lilishop_truncate_if_exists`('li_refund_log');
CALL `sp_lilishop_truncate_if_exists`('li_wallet_log');
CALL `sp_lilishop_truncate_if_exists`('payment_log');

-- ---------- 营销 ----------
CALL `sp_lilishop_truncate_if_exists`('li_coupon');
CALL `sp_lilishop_truncate_if_exists`('li_coupon_activity');
CALL `sp_lilishop_truncate_if_exists`('li_coupon_activity_item');
CALL `sp_lilishop_truncate_if_exists`('li_full_discount');
CALL `sp_lilishop_truncate_if_exists`('li_flash_discount');
CALL `sp_lilishop_truncate_if_exists`('li_nth_item_discount');
CALL `sp_lilishop_truncate_if_exists`('li_pintuan');
CALL `sp_lilishop_truncate_if_exists`('li_promotion_goods');
CALL `sp_lilishop_truncate_if_exists`('li_seckill');
CALL `sp_lilishop_truncate_if_exists`('li_seckill_apply');
CALL `sp_lilishop_truncate_if_exists`('li_kanjia_activity');
CALL `sp_lilishop_truncate_if_exists`('li_kanjia_activity_goods');
CALL `sp_lilishop_truncate_if_exists`('li_kanjia_activity_log');
CALL `sp_lilishop_truncate_if_exists`('li_points_goods');
CALL `sp_lilishop_truncate_if_exists`('li_points_goods_category');
CALL `sp_lilishop_truncate_if_exists`('li_wholesale');
CALL `sp_lilishop_truncate_if_exists`('li_special');
CALL `sp_lilishop_truncate_if_exists`('li_gift_card_cash_activity');
CALL `sp_lilishop_truncate_if_exists`('li_gift_card_cash_create_batch');
CALL `sp_lilishop_truncate_if_exists`('li_gift_card_cash_credential');
CALL `sp_lilishop_truncate_if_exists`('li_gift_card_cash_issue_batch');
CALL `sp_lilishop_truncate_if_exists`('li_gift_card_cash_user_card');

-- ---------- 分销 ----------
CALL `sp_lilishop_truncate_if_exists`('li_distribution');
CALL `sp_lilishop_truncate_if_exists`('li_distribution_cash');
CALL `sp_lilishop_truncate_if_exists`('li_distribution_goods');
CALL `sp_lilishop_truncate_if_exists`('li_distribution_order');
CALL `sp_lilishop_truncate_if_exists`('li_distribution_selected_goods');

-- ---------- 采购 / 库存 / 报损 ----------
CALL `sp_lilishop_truncate_if_exists`('li_procurement_order');
CALL `sp_lilishop_truncate_if_exists`('li_procurement_order_item');
CALL `sp_lilishop_truncate_if_exists`('li_procurement_inbound');
CALL `sp_lilishop_truncate_if_exists`('li_procurement_inbound_item');
CALL `sp_lilishop_truncate_if_exists`('li_purchase_order');
CALL `sp_lilishop_truncate_if_exists`('li_purchase_order_item');
CALL `sp_lilishop_truncate_if_exists`('li_purchase_quoted');
CALL `sp_lilishop_truncate_if_exists`('li_purchase_quoted_item');
CALL `sp_lilishop_truncate_if_exists`('li_inventory_count');
CALL `sp_lilishop_truncate_if_exists`('li_inventory_count_item');
CALL `sp_lilishop_truncate_if_exists`('li_damage_report');
CALL `sp_lilishop_truncate_if_exists`('li_damage_report_item');
CALL `sp_lilishop_truncate_if_exists`('li_stock_reason');

-- ---------- 直播 / 小程序直播 ----------
CALL `sp_lilishop_truncate_if_exists`('li_live_block');
CALL `sp_lilishop_truncate_if_exists`('li_live_coupon');
CALL `sp_lilishop_truncate_if_exists`('li_live_goods');
CALL `sp_lilishop_truncate_if_exists`('li_live_message');
CALL `sp_lilishop_truncate_if_exists`('li_live_room');
CALL `sp_lilishop_truncate_if_exists`('li_live_user');
CALL `sp_lilishop_truncate_if_exists`('li_studio');
CALL `sp_lilishop_truncate_if_exists`('li_studio_commodity');
CALL `sp_lilishop_truncate_if_exists`('li_commodity');

-- ---------- 微信视频号 ----------
CALL `sp_lilishop_truncate_if_exists`('li_wx_channel_category');
CALL `sp_lilishop_truncate_if_exists`('li_wx_channel_category_mapping');
CALL `sp_lilishop_truncate_if_exists`('li_wx_channel_goods');
CALL `sp_lilishop_truncate_if_exists`('li_wx_channel_order');
CALL `sp_lilishop_truncate_if_exists`('li_wx_channel_refund');

-- ---------- IM / 客服 / 消息 ----------
CALL `sp_lilishop_truncate_if_exists`('li_im_message');
CALL `sp_lilishop_truncate_if_exists`('li_im_talk');
CALL `sp_lilishop_truncate_if_exists`('li_message');
CALL `sp_lilishop_truncate_if_exists`('li_seat');
CALL `sp_lilishop_truncate_if_exists`('li_seat_setting');
CALL `sp_lilishop_truncate_if_exists`('li_service_notice');
CALL `sp_lilishop_truncate_if_exists`('li_sms_reach');

-- ---------- 页面装修 / 文件 / 其它 ----------
CALL `sp_lilishop_truncate_if_exists`('li_page_data');
CALL `sp_lilishop_truncate_if_exists`('li_file');
CALL `sp_lilishop_truncate_if_exists`('li_file_directory');
CALL `sp_lilishop_truncate_if_exists`('li_feedback');
CALL `sp_lilishop_truncate_if_exists`('li_qa');
CALL `sp_lilishop_truncate_if_exists`('li_short_link');
CALL `sp_lilishop_truncate_if_exists`('li_verification_source');
CALL `sp_lilishop_truncate_if_exists`('li_system_log');
CALL `sp_lilishop_truncate_if_exists`('li_department');
CALL `sp_lilishop_truncate_if_exists`('li_department_role');
CALL `sp_lilishop_truncate_if_exists`('li_data_report_form');
CALL `sp_lilishop_truncate_if_exists`('li_data_report_form_item');
CALL `sp_lilishop_truncate_if_exists`('li_s_platform_view_data');

DROP PROCEDURE IF EXISTS `sp_lilishop_truncate_if_exists`;
SET FOREIGN_KEY_CHECKS = 1;

-- =============================================================================
-- 执行后建议检查：
--   1. 管理端能否用 admin 登录
--   2. 菜单是否正常
--   3. 修改 li_setting 中的域名 / OSS / 支付 / 短信配置
--   4. 重新创建类目、店铺、商品
-- =============================================================================
