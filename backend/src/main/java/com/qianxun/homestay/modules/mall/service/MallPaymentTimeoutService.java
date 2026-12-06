package com.qianxun.homestay.modules.mall.service;

/** 商城支付超时及渠道对账。 */
public interface MallPaymentTimeoutService {
    /** 处理一笔到期交易，仅在渠道明确关闭后释放微信预占。 */ void closeExpired(Long paymentId);
    /** 关闭当前会员的未支付交易，渠道状态不明时保留预占。 */
    void closeMyPayment(Long memberId, String paymentNo);
}
