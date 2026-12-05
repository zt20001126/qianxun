package com.qianxun.homestay.modules.refund;

import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

import com.qianxun.homestay.modules.payment.entity.PaymentEntity;
import com.qianxun.homestay.modules.payment.enums.PaymentMethod;
import com.qianxun.homestay.modules.payment.enums.PaymentStatus;
import com.qianxun.homestay.modules.payment.mapper.PaymentMapper;
import com.qianxun.homestay.modules.payment.provider.WechatPayGateway;
import com.qianxun.homestay.modules.refund.entity.RefundEntity;
import com.qianxun.homestay.modules.refund.enums.RefundStatus;
import com.qianxun.homestay.modules.refund.mapper.RefundMapper;
import com.qianxun.homestay.modules.refund.service.WechatRefundTransactionService;
import com.qianxun.homestay.modules.refund.service.impl.WechatRefundReconciliationServiceImpl;
import com.wechat.pay.java.service.refund.model.Amount;
import com.wechat.pay.java.service.refund.model.Refund;
import com.wechat.pay.java.service.refund.model.Status;
import java.math.BigDecimal;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/** 验证渠道对账只在微信结果与本地记录一致时更新退款。 */
class WechatRefundReconciliationServiceImplTest {
    private final RefundMapper refunds = mock(RefundMapper.class);
    private final PaymentMapper payments = mock(PaymentMapper.class);
    private final WechatPayGateway gateway = mock(WechatPayGateway.class);
    private final WechatRefundTransactionService transactions = mock(WechatRefundTransactionService.class);
    private final WechatRefundReconciliationServiceImpl service =
            new WechatRefundReconciliationServiceImpl(refunds, payments, gateway, transactions);
    private Refund remote;

    @BeforeEach
    void setup() {
        RefundEntity local = new RefundEntity();
        local.setOrderId(1L); local.setPaymentId(2L); local.setAmount(new BigDecimal("10.00"));
        local.setStatus(RefundStatus.PENDING);
        PaymentEntity payment = new PaymentEntity();
        payment.setId(2L); payment.setPaymentNo("PAY1"); payment.setTransactionId("TX1");
        payment.setPaymentMethod(PaymentMethod.WECHAT); payment.setStatus(PaymentStatus.SUCCESS);
        payment.setAmount(new BigDecimal("10.00"));
        remote = new Refund();
        remote.setStatus(Status.SUCCESS); remote.setOutRefundNo("RF1"); remote.setOutTradeNo("PAY1");
        remote.setTransactionId("TX1"); remote.setRefundId("WX1");
        Amount amount = new Amount(); amount.setTotal(1000L); amount.setRefund(1000L); amount.setCurrency("CNY");
        remote.setAmount(amount);
        when(refunds.findByRefundNo("RF1")).thenReturn(local);
        when(payments.findByOrderId(1L)).thenReturn(payment);
        when(gateway.queryRefund("RF1")).thenReturn(remote);
    }

    @Test
    void successCompletesUsingVerifiedWechatData() {
        service.reconcile("RF1");
        verify(transactions).complete("RF1", "PAY1", "TX1", new BigDecimal("10.00"),
                new BigDecimal("10.00"), "WX1");
        verify(gateway, never()).createRefund(any(), any(), any(), any(), any());
    }

    @Test
    void processingDoesNotReleaseRoom() {
        remote.setStatus(Status.PROCESSING);
        service.reconcile("RF1");
        verify(transactions, never()).complete(any(), any(), any(), any(), any(), any());
        verify(transactions, never()).fail(any(), any());
    }

    @Test
    void mismatchedAmountDoesNotComplete() {
        remote.getAmount().setRefund(999L);
        assertThatThrownBy(() -> service.reconcile("RF1")).isInstanceOf(IllegalStateException.class);
        verify(transactions, never()).complete(any(), any(), any(), any(), any(), any());
    }

    @Test
    void queryFailureDoesNotComplete() {
        when(gateway.queryRefund("RF1")).thenThrow(new IllegalStateException());
        assertThatThrownBy(() -> service.reconcile("RF1")).isInstanceOf(IllegalStateException.class);
        verify(transactions, never()).complete(any(), any(), any(), any(), any(), any());
    }
}
