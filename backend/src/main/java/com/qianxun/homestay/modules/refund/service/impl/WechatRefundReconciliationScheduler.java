package com.qianxun.homestay.modules.refund.service.impl;

import com.qianxun.homestay.modules.refund.entity.RefundEntity;
import com.qianxun.homestay.modules.refund.mapper.RefundMapper;
import com.qianxun.homestay.modules.refund.service.WechatRefundReconciliationService;
import java.util.List;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/** 分批检查住宿微信退款，失败记录留待下轮重试。 */
@Component
public class WechatRefundReconciliationScheduler {
    private static final Logger LOGGER = LoggerFactory.getLogger(WechatRefundReconciliationScheduler.class);
    private static final int BATCH_SIZE = 100;
    private final RefundMapper refundMapper;
    private final WechatRefundReconciliationService reconciliationService;
    private long cursor;

    public WechatRefundReconciliationScheduler(RefundMapper refundMapper,
            WechatRefundReconciliationService reconciliationService) {
        this.refundMapper = refundMapper;
        this.reconciliationService = reconciliationService;
    }

    /** 每轮处理一批，游标轮转防止长期失败的记录阻塞其他退款。 */
    @Scheduled(fixedDelayString = "${booking.refund-reconciliation-interval-ms:60000}")
    public void reconcilePendingRefunds() {
        List<RefundEntity> refunds = refundMapper.findPendingWechatAfter(cursor, BATCH_SIZE);
        for (RefundEntity refund : refunds) {
            cursor = refund.getId();
            try {
                reconciliationService.reconcile(refund.getRefundNo());
            } catch (RuntimeException exception) {
                LOGGER.warn("微信退款对账未完成 refund_id={} exception={}", refund.getId(),
                        exception.getClass().getSimpleName());
            }
        }
        if (refunds.size() < BATCH_SIZE) {
            cursor = 0;
        }
    }
}
