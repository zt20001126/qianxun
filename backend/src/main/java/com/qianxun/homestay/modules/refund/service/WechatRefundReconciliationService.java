package com.qianxun.homestay.modules.refund.service;

/** 依据微信查询结果补偿待处理的住宿退款。 */
public interface WechatRefundReconciliationService {
    /** 查询并处理一笔待处理退款，微信查询在数据库事务外执行。 */
    void reconcile(String refundNo);
}
