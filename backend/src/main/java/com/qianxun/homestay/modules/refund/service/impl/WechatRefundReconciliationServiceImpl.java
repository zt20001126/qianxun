package com.qianxun.homestay.modules.refund.service.impl;

import com.qianxun.homestay.modules.payment.entity.PaymentEntity;
import com.qianxun.homestay.modules.payment.enums.PaymentMethod;
import com.qianxun.homestay.modules.payment.enums.PaymentStatus;
import com.qianxun.homestay.modules.payment.mapper.PaymentMapper;
import com.qianxun.homestay.modules.payment.provider.WechatPayGateway;
import com.qianxun.homestay.modules.refund.entity.RefundEntity;
import com.qianxun.homestay.modules.refund.enums.RefundStatus;
import com.qianxun.homestay.modules.refund.mapper.RefundMapper;
import com.qianxun.homestay.modules.refund.service.WechatRefundReconciliationService;
import com.qianxun.homestay.modules.refund.service.WechatRefundTransactionService;
import com.wechat.pay.java.service.refund.model.Refund;
import com.wechat.pay.java.service.refund.model.Status;
import java.math.BigDecimal;
import java.util.Objects;
import org.springframework.stereotype.Service;

/** 查询微信退款状态并复用事务服务完成订单取消和积分返还。 */
@Service
public class WechatRefundReconciliationServiceImpl implements WechatRefundReconciliationService {
    private final RefundMapper refundMapper;
    private final PaymentMapper paymentMapper;
    private final WechatPayGateway gateway;
    private final WechatRefundTransactionService transactions;

    public WechatRefundReconciliationServiceImpl(RefundMapper refundMapper, PaymentMapper paymentMapper,
            WechatPayGateway gateway, WechatRefundTransactionService transactions) {
        this.refundMapper = refundMapper;
        this.paymentMapper = paymentMapper;
        this.gateway = gateway;
        this.transactions = transactions;
    }

    @Override
    public void reconcile(String refundNo) {
        RefundEntity local = refundMapper.findByRefundNo(refundNo);
        if (local == null || local.getStatus() != RefundStatus.PENDING) {
            return;
        }
        PaymentEntity payment = paymentMapper.findByOrderId(local.getOrderId());
        if (payment == null || !Objects.equals(local.getPaymentId(), payment.getId())
                || payment.getPaymentMethod() != PaymentMethod.WECHAT || payment.getStatus() != PaymentStatus.SUCCESS
                || payment.getTransactionId() == null || payment.getTransactionId().isBlank()
                || payment.getPaymentNo() == null || payment.getPaymentNo().isBlank()) {
            throw new IllegalStateException("退款关联支付记录不一致");
        }
        // 网络查询不持有数据库行锁；最终事务会重新锁定并校验记录。
        Refund remote = gateway.queryRefund(refundNo);
        if (remote == null || remote.getStatus() == null) {
            throw new IllegalStateException("微信退款查询结果缺少状态");
        }
        if (!Objects.equals(refundNo, remote.getOutRefundNo())
                || !Objects.equals(payment.getPaymentNo(), remote.getOutTradeNo())
                || !Objects.equals(payment.getTransactionId(), remote.getTransactionId())
                || remote.getAmount() == null || remote.getAmount().getRefund() == null
                || remote.getAmount().getTotal() == null
                || (remote.getAmount().getCurrency() != null && !"CNY".equals(remote.getAmount().getCurrency()))
                || local.getAmount().compareTo(BigDecimal.valueOf(remote.getAmount().getRefund(), 2)) != 0
                || payment.getAmount().compareTo(BigDecimal.valueOf(remote.getAmount().getTotal(), 2)) != 0) {
            throw new IllegalStateException("微信退款查询结果与本地记录不一致");
        }
        if (remote.getStatus() == Status.SUCCESS) {
            if (remote.getRefundId() == null || remote.getRefundId().isBlank()) {
                throw new IllegalStateException("微信退款查询结果缺少退款单号");
            }
            transactions.complete(remote.getOutRefundNo(), remote.getOutTradeNo(), remote.getTransactionId(),
                    BigDecimal.valueOf(remote.getAmount().getRefund(), 2),
                    BigDecimal.valueOf(remote.getAmount().getTotal(), 2), remote.getRefundId());
        } else if (remote.getStatus() == Status.CLOSED || remote.getStatus() == Status.ABNORMAL) {
            transactions.fail(refundNo, "微信退款状态：" + remote.getStatus().name());
        }
    }
}
