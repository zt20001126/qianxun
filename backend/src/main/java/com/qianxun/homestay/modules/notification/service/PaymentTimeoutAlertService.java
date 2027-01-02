package com.qianxun.homestay.modules.notification.service;

import com.qianxun.homestay.modules.payment.entity.ExpiredPaymentCandidate;
import java.time.LocalDateTime;
import java.util.List;

/** 向管理员汇总微信支付超时异常。 */
public interface PaymentTimeoutAlertService {
    /** 发送本批未确认交易的汇总，全部收件人发送成功时返回真。 */
    boolean send(List<ExpiredPaymentCandidate> candidates, LocalDateTime now);
}
