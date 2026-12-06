package com.qianxun.homestay.modules.mall;

import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

import com.qianxun.homestay.common.exception.BusinessException;
import com.qianxun.homestay.modules.mall.entity.MallPaymentEntity;
import com.qianxun.homestay.modules.mall.mapper.MallPaymentMapper;
import com.qianxun.homestay.modules.mall.service.MallPaymentService;
import com.qianxun.homestay.modules.mall.service.impl.MallPaymentTimeoutServiceImpl;
import com.qianxun.homestay.modules.payment.config.WechatPayProperties;
import com.qianxun.homestay.modules.payment.provider.WechatPayGateway;
import com.wechat.pay.java.service.payments.model.Transaction;
import com.wechat.pay.java.service.payments.model.TransactionAmount;
import com.wechat.pay.java.service.payments.model.TransactionPayer;
import org.junit.jupiter.api.Test;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.SimpleTransactionStatus;

/** 商城主动关单的会员权限、渠道确认与幂等规则。 */
class MallPaymentCloseTest {
    private final MallPaymentMapper payments = mock(MallPaymentMapper.class);
    private final WechatPayGateway gateway = mock(WechatPayGateway.class);
    private final MallPaymentService settlement = mock(MallPaymentService.class);
    private final WechatPayProperties properties = new WechatPayProperties();
    private final PlatformTransactionManager manager = mock(PlatformTransactionManager.class);
    private final MallPaymentTimeoutServiceImpl service;

    MallPaymentCloseTest() {
        when(manager.getTransaction(any())).thenAnswer(invocation -> new SimpleTransactionStatus());
        properties.setAppId("app");
        properties.setMerchantId("merchant");
        service = new MallPaymentTimeoutServiceImpl(payments, settlement, gateway, properties, manager);
    }

    private MallPaymentEntity payment(String method, String status, String prepayId) {
        MallPaymentEntity result = new MallPaymentEntity();
        result.setId(1L); result.setMemberId(2L); result.setPaymentNo("M1");
        result.setPaymentMethod(method); result.setStatus(status); result.setWechatPrepayId(prepayId);
        when(payments.findByPaymentNoForUpdate("M1")).thenReturn(result);
        return result;
    }

    @Test void ownerCanCloseLocalPaymentButOtherMembersCannot() {
        payment("MOCK", "PENDING", null);
        assertThatThrownBy(() -> service.closeMyPayment(3L, "M1")).isInstanceOf(BusinessException.class);
        verify(payments, never()).markClosed(any());
        when(payments.markClosed(1L)).thenReturn(1);
        service.closeMyPayment(2L, "M1");
        verify(payments).markClosed(1L);
        verifyNoInteractions(gateway);
    }

    @Test void alreadyPaidOrClosedIsIdempotent() {
        for (String status : new String[] {"SUCCESS", "CLOSED"}) {
            payment("WECHAT", status, "wx-id");
            service.closeMyPayment(2L, "M1");
        }
        verify(payments, never()).markClosed(any());
        verifyNoInteractions(gateway);
    }

    @Test void wechatCloseMustBeConfirmedBeforeRelease() {
        MallPaymentEntity payment = payment("WECHAT", "PENDING", "wx-id");
        when(payments.findByIdForUpdate(1L)).thenReturn(payment);
        when(payments.markClosed(1L)).thenReturn(1);
        service.closeMyPayment(2L, "M1");
        var order = inOrder(gateway, payments);
        order.verify(gateway).closePayment("M1");
        order.verify(payments).markClosed(1L);
    }

    @Test void creatingAndUnknownChannelStateKeepReservation() {
        payment("WECHAT", "PENDING", "__CREATING__");
        assertThatThrownBy(() -> service.closeMyPayment(2L, "M1")).isInstanceOf(BusinessException.class);
        MallPaymentEntity payment = payment("WECHAT", "PENDING", "wx-id");
        when(payments.findById(1L)).thenReturn(payment);
        doThrow(new IllegalStateException()).when(gateway).closePayment("M1");
        doThrow(new IllegalStateException()).when(gateway).queryPayment("M1");
        assertThatThrownBy(() -> service.closeMyPayment(2L, "M1")).isInstanceOf(BusinessException.class);
        verify(payments, never()).markClosed(any());
    }

    @Test void changedPrepayMarkerDoesNotReleaseReservation() {
        payment("WECHAT", "PENDING", "old-id");
        MallPaymentEntity current = new MallPaymentEntity();
        current.setStatus("PENDING");
        current.setWechatPrepayId("__CREATING__");
        when(payments.findByIdForUpdate(1L)).thenReturn(current);
        assertThatThrownBy(() -> service.closeMyPayment(2L, "M1")).isInstanceOf(BusinessException.class);
        verify(payments, never()).markClosed(any());
    }

    @Test void wechatAlreadyPaidIsSettledInsteadOfClosed() {
        MallPaymentEntity pending = payment("WECHAT", "PENDING", "wx-id");
        MallPaymentEntity paid = new MallPaymentEntity();
        paid.setStatus("SUCCESS");
        when(payments.findById(1L)).thenReturn(paid);
        doThrow(new IllegalStateException()).when(gateway).closePayment("M1");
        Transaction transaction = new Transaction();
        transaction.setTradeState(Transaction.TradeStateEnum.SUCCESS);
        transaction.setAppid("app"); transaction.setMchid("merchant"); transaction.setOutTradeNo("M1");
        transaction.setTransactionId("wx-transaction"); transaction.setSuccessTime("2026-12-06T12:00:00+08:00");
        TransactionAmount amount = new TransactionAmount(); amount.setTotal(100); amount.setCurrency("CNY");
        TransactionPayer payer = new TransactionPayer(); payer.setOpenid("openid");
        transaction.setAmount(amount); transaction.setPayer(payer);
        when(gateway.queryPayment(pending.getPaymentNo())).thenReturn(transaction);
        service.closeMyPayment(2L, "M1");
        verify(settlement).settleWechat(eq("M1"), eq("wx-transaction"), any(), any(), eq("openid"));
        verify(payments, never()).markClosed(any());
    }
}
