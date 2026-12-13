package com.qianxun.homestay.modules.notification.vo;

import java.time.OffsetDateTime;

/** 管理后台新订单提醒，不包含顾客隐私。 */
public record OrderVoiceNotificationVO(
        /** 当前服务实例内的事件序号。 */ String sequence,
        /** 订单类别。 */ String type,
        /** 正式订单编号。 */ String orderId,
        /** 订单支付时间。 */ OffsetDateTime occurredAt) { }
