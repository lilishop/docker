-- 管理端「Webhook 订阅」与「消息队列运维」菜单增量初始化脚本；作者 Bulbasaur；创建日期 2026-12-08。
-- 先选择目标数据库（如 lilishop 或 lilishop_123）再执行；仅向 li_menu 幂等补齐两条系统设置二级菜单，不写入 li_role_menu 或扩大角色授权。
SET NAMES utf8mb4;

-- 1. 系统设置 -> Webhook 订阅（紧随「定时任务」之后，权限前缀 /manager/setting/webhook*）
INSERT INTO `li_menu` (
    `id`, `create_by`, `create_time`, `delete_flag`, `update_by`, `update_time`,
    `front_route`, `level`, `name`, `parent_id`, `path`, `sort_order`, `title`, `permission`
)
SELECT
    2057668382760361990,
    'Bulbasaur',
    NOW(),
    b'0',
    'Bulbasaur',
    NOW(),
    'sys/webhook/index',
    2,
    'webhookManage',
    '1349237129847005184',
    'webhook',
    11.00,
    'Webhook订阅',
    '/manager/setting/webhook*'
WHERE EXISTS (
    SELECT 1 FROM information_schema.TABLES
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'li_menu'
)
AND EXISTS (
    SELECT 1 FROM `li_menu` WHERE `id` = 1349237129847005184
)
AND NOT EXISTS (
    SELECT 1 FROM `li_menu`
    WHERE `id` = 2057668382760361990 OR `front_route` = 'sys/webhook/index'
);

-- 2. 系统设置 -> 消息队列运维（紧随「Webhook订阅」之后，权限前缀 /manager/setting/mq*）
INSERT INTO `li_menu` (
    `id`, `create_by`, `create_time`, `delete_flag`, `update_by`, `update_time`,
    `front_route`, `level`, `name`, `parent_id`, `path`, `sort_order`, `title`, `permission`
)
SELECT
    2057668382760361991,
    'Bulbasaur',
    NOW(),
    b'0',
    'Bulbasaur',
    NOW(),
    'sys/message-queue/index',
    2,
    'messageQueueManage',
    '1349237129847005184',
    'message-queue',
    12.00,
    '消息队列运维',
    '/manager/setting/mq*'
WHERE EXISTS (
    SELECT 1 FROM information_schema.TABLES
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'li_menu'
)
AND EXISTS (
    SELECT 1 FROM `li_menu` WHERE `id` = 1349237129847005184
)
AND NOT EXISTS (
    SELECT 1 FROM `li_menu`
    WHERE `id` = 2057668382760361991 OR `front_route` = 'sys/message-queue/index'
);
