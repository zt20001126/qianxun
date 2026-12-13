package com.qianxun.homestay.modules.notification.vo;

import java.util.List;

/** 新订单提醒及断线恢复游标。 */
public record OrderVoiceNotificationPageVO(
        /** 服务启动实例标识。 */ String instanceId,
        /** 下次查询的事件序号。 */ String nextAfter,
        /** 本批新订单。 */ List<OrderVoiceNotificationVO> events,
        /** 是否还有待获取的事件。 */ boolean hasMore,
        /** 事件缓存是否存在缺口。 */ boolean gap) { }
