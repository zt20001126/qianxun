package com.qianxun.homestay.modules.notification.service;

import com.qianxun.homestay.modules.notification.event.OrderNotificationEvent;
import com.qianxun.homestay.modules.notification.vo.OrderVoiceNotificationPageVO;

/** 管理后台订单语音提醒服务。 */
public interface OrderVoiceNotificationService {
    /** 接收已提交的支付事件。 */
    void record(OrderNotificationEvent event);

    /** 按游标读取新订单提醒，初次查询只获取当前位置。 */
    OrderVoiceNotificationPageVO findSince(String instanceId, String after);
}
