package com.qianxun.homestay.modules.payment.service.impl;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.qianxun.homestay.modules.notification.service.PaymentTimeoutAlertService;
import com.qianxun.homestay.modules.payment.entity.ExpiredPaymentCandidate;
import com.qianxun.homestay.modules.payment.entity.PaymentEntity;
import com.qianxun.homestay.modules.payment.enums.PaymentStatus;
import com.qianxun.homestay.modules.payment.mapper.PaymentMapper;
import com.qianxun.homestay.modules.payment.service.PaymentTimeoutService;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.concurrent.atomic.AtomicReference;
import java.util.stream.LongStream;
import org.junit.jupiter.api.Test;

/** 验证扫描公平性、重试间隔和异常邮件节流。 */
class PaymentTimeoutSchedulerTest {
    private final PaymentMapper mapper = mock(PaymentMapper.class);
    private final PaymentTimeoutService timeout = mock(PaymentTimeoutService.class);
    private final PaymentTimeoutAlertService alert = mock(PaymentTimeoutAlertService.class);
    private final AtomicReference<LocalDateTime> time = new AtomicReference<>(LocalDateTime.of(2027, 1, 1, 12, 0));
    private final PaymentTimeoutScheduler scheduler = new PaymentTimeoutScheduler(mapper, timeout, alert, time::get);

    @Test
    void appliesBackoffAndSendsFirstAndHourlyAlerts() {
        LocalDateTime expires = time.get();
        setup(List.of(candidate(1, expires)));
        scheduler.closeExpiredPayments();
        time.set(expires.plusSeconds(29)); scheduler.closeExpiredPayments();
        verify(timeout, times(1)).closeExpiredPayment(1L);
        time.set(expires.plusSeconds(30)); scheduler.closeExpiredPayments();
        verify(timeout, times(2)).closeExpiredPayment(1L);
        time.set(expires.plusMinutes(10)); scheduler.closeExpiredPayments();
        verify(alert, times(1)).send(any(), any());
        time.set(expires.plusMinutes(14)); scheduler.closeExpiredPayments();
        verify(timeout, times(3)).closeExpiredPayment(1L);
        time.set(expires.plusMinutes(15)); scheduler.closeExpiredPayments();
        verify(timeout, times(4)).closeExpiredPayment(1L);
        time.set(expires.plusMinutes(60)); scheduler.closeExpiredPayments();
        time.set(expires.plusMinutes(70)); scheduler.closeExpiredPayments();
        verify(alert, times(2)).send(any(), any());
        verify(timeout, times(5)).closeExpiredPayment(1L);
        time.set(expires.plusMinutes(90)); scheduler.closeExpiredPayments();
        verify(timeout, times(6)).closeExpiredPayment(1L);
    }

    @Test
    void continuesPastFirstFiveHundredEvenWhenFirstTradeFails() {
        List<ExpiredPaymentCandidate> candidates = LongStream.rangeClosed(1, 620)
                .mapToObj(id -> candidate(id, time.get().minusMinutes(11))).toList();
        setup(candidates);
        doThrow(new IllegalStateException()).when(timeout).closeExpiredPayment(1L);
        scheduler.closeExpiredPayments();
        verify(timeout).closeExpiredPayment(500L);
        scheduler.closeExpiredPayments();
        verify(timeout).closeExpiredPayment(620L);
        verify(alert, times(2)).send(any(), any());
    }

    @Test
    void failedMailIsRetriedAfterFiveMinutesAndDoesNotAffectClosing() {
        LocalDateTime expires = time.get().minusMinutes(11);
        setup(List.of(candidate(1, expires)));
        when(alert.send(any(), any())).thenReturn(false, true);
        scheduler.closeExpiredPayments();
        time.updateAndGet(t -> t.plusMinutes(4)); scheduler.closeExpiredPayments();
        verify(alert, times(1)).send(any(), any());
        time.updateAndGet(t -> t.plusMinutes(1)); scheduler.closeExpiredPayments();
        verify(alert, times(2)).send(any(), any());
        verify(timeout, times(2)).closeExpiredPayment(1L);
    }

    @Test
    void confirmedClosureDoesNotSendAnAlarm() {
        setup(List.of(candidate(1, time.get().minusMinutes(11))));
        PaymentEntity closed = new PaymentEntity(); closed.setStatus(PaymentStatus.CLOSED);
        when(mapper.findById(1L)).thenReturn(closed);
        scheduler.closeExpiredPayments();
        verify(alert, times(0)).send(any(), any());
        assertThat(closed.getStatus()).isEqualTo(PaymentStatus.CLOSED);
    }

    @Test
    void restartReattemptsAndMayRepeatAlertWithoutPersistentState() {
        setup(List.of(candidate(1, time.get().minusMinutes(11))));
        scheduler.closeExpiredPayments();
        var restarted = new PaymentTimeoutScheduler(mapper, timeout, alert, time::get);
        restarted.closeExpiredPayments();
        verify(timeout, times(2)).closeExpiredPayment(1L);
        verify(alert, times(2)).send(any(), any());
    }

    @Test
    void oldMockPaymentIsNotIncludedInWechatAlarm() {
        var expires = time.get().minusMinutes(11);
        setup(List.of(new ExpiredPaymentCandidate(1L, "MOCK-1", "204", LocalDate.of(2027, 2, 1),
                LocalDate.of(2027, 2, 2), expires, "MOCK")));
        scheduler.closeExpiredPayments();
        verify(timeout).closeExpiredPayment(1L);
        verify(alert, times(0)).send(any(), any());
    }

    private void setup(List<ExpiredPaymentCandidate> candidates) {
        when(mapper.findExpiredPayments(any(), anyLong(), anyInt())).thenAnswer(call -> {
            long after = call.getArgument(1); int limit = call.getArgument(2);
            return candidates.stream().filter(item -> item.id() > after).limit(limit).toList();
        });
        PaymentEntity pending = new PaymentEntity(); pending.setStatus(PaymentStatus.PENDING);
        when(mapper.findById(anyLong())).thenReturn(pending);
        when(alert.send(any(), any())).thenReturn(true);
    }

    private ExpiredPaymentCandidate candidate(long id, LocalDateTime expires) {
        return new ExpiredPaymentCandidate(id, "P" + id, "204", LocalDate.of(2027, 2, 1),
                LocalDate.of(2027, 2, 2), expires, "WECHAT");
    }
}
