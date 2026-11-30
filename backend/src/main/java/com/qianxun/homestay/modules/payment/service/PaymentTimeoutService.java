package com.qianxun.homestay.modules.payment.service;

/** 关闭未支付的住宿交易并释放临时占用。 */
public interface PaymentTimeoutService {

    /** 锁定支付、预订、客房及会员记录后关闭到期交易。 */
    void closeExpiredPayment(Long paymentId);

    /** 离开支付页时关闭本人尚未支付的住宿交易，已结束的交易可重复调用。 */
    void closeMyPayment(Long memberId, String paymentNo);
}
