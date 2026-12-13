package com.qianxun.homestay.modules.notification.listener;

import com.qianxun.homestay.modules.notification.event.OrderNotificationEvent;
import com.qianxun.homestay.modules.notification.service.OrderVoiceNotificationService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

/** 订单成功提交后独立记录后台提醒，失败不影响支付结果。 */
@Component
public class OrderVoiceNotificationListener {
    private static final Logger LOGGER = LoggerFactory.getLogger(OrderVoiceNotificationListener.class);
    private final OrderVoiceNotificationService service;

    public OrderVoiceNotificationListener(OrderVoiceNotificationService service) { this.service = service; }

    /** 仅消费支付成功事件；其他事件由服务忽略。 */
    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    public void onOrderChanged(OrderNotificationEvent event) {
        try {
            service.record(event);
        } catch (RuntimeException ex) {
            LOGGER.error("记录订单语音提醒失败，订单编号={}，类型={}", event.orderId(), event.type(), ex);
        }
    }
}
