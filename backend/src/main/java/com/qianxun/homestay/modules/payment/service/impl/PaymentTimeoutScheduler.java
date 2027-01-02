package com.qianxun.homestay.modules.payment.service.impl;

import com.qianxun.homestay.modules.notification.service.PaymentTimeoutAlertService;
import com.qianxun.homestay.modules.payment.entity.ExpiredPaymentCandidate;
import com.qianxun.homestay.modules.payment.entity.PaymentEntity;
import com.qianxun.homestay.modules.payment.enums.PaymentStatus;
import com.qianxun.homestay.modules.payment.mapper.PaymentMapper;
import com.qianxun.homestay.modules.payment.service.PaymentTimeoutService;
import java.time.Duration;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.function.Supplier;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/** 分批重试到期交易，并向管理员汇总长期未确认的微信交易。 */
@Component
public class PaymentTimeoutScheduler {
    private static final Logger LOGGER = LoggerFactory.getLogger(PaymentTimeoutScheduler.class);
    private static final ZoneId BUSINESS_ZONE = ZoneId.of("Asia/Shanghai");
    private static final int BATCH_SIZE = 100;
    private static final int MAX_PER_SCAN = 500;
    private static final long MAX_SCAN_NANOS = Duration.ofSeconds(20).toNanos();
    private static final Duration ALERT_AFTER = Duration.ofMinutes(10);
    private static final Duration ALERT_INTERVAL = Duration.ofHours(1);
    private static final Duration FAILED_ALERT_INTERVAL = Duration.ofMinutes(5);
    private final PaymentMapper paymentMapper;
    private final PaymentTimeoutService paymentTimeoutService;
    private final PaymentTimeoutAlertService alertService;
    private final Supplier<LocalDateTime> now;
    private final Map<Long, RetryState> retryStates = new HashMap<>();
    private long cursor;

    @Autowired
    public PaymentTimeoutScheduler(PaymentMapper paymentMapper, PaymentTimeoutService paymentTimeoutService,
            PaymentTimeoutAlertService alertService) {
        this(paymentMapper, paymentTimeoutService, alertService, () -> LocalDateTime.now(BUSINESS_ZONE));
    }

    PaymentTimeoutScheduler(PaymentMapper paymentMapper, PaymentTimeoutService paymentTimeoutService,
            PaymentTimeoutAlertService alertService, Supplier<LocalDateTime> now) {
        this.paymentMapper = paymentMapper;
        this.paymentTimeoutService = paymentTimeoutService;
        this.alertService = alertService;
        this.now = now;
    }

    /** 每次有界扫描并延续游标，避免长期异常交易阻塞后续记录。 */
    @Scheduled(fixedDelayString = "${booking.payment-timeout-scan-interval-ms:30000}")
    public synchronized void closeExpiredPayments() {
        LocalDateTime scanTime = now.get();
        long started = System.nanoTime();
        int scanned = 0;
        List<ExpiredPaymentCandidate> alerts = new ArrayList<>();
        while (scanned < MAX_PER_SCAN && System.nanoTime() - started < MAX_SCAN_NANOS) {
            List<ExpiredPaymentCandidate> batch = paymentMapper.findExpiredPayments(scanTime, cursor,
                    Math.min(BATCH_SIZE, MAX_PER_SCAN - scanned));
            if (batch.isEmpty()) {
                cursor = 0;
                break;
            }
            for (ExpiredPaymentCandidate candidate : batch) {
                cursor = candidate.id();
                scanned++;
                try {
                    process(candidate, scanTime, alerts);
                } catch (RuntimeException exception) {
                    LOGGER.error("处理过期支付失败，payment_id={}，错误类型={}", candidate.id(), exception.getClass().getSimpleName());
                }
                if (System.nanoTime() - started >= MAX_SCAN_NANOS) break;
            }
            if (batch.size() < BATCH_SIZE && scanned < MAX_PER_SCAN
                    && cursor == batch.get(batch.size() - 1).id()) {
                cursor = 0;
                break;
            }
        }
        if (!alerts.isEmpty()) {
            boolean sent;
            try {
                sent = alertService.send(alerts, scanTime);
            } catch (RuntimeException exception) {
                LOGGER.error("微信支付异常汇总邮件发送失败，错误类型={}", exception.getClass().getSimpleName());
                sent = false;
            }
            for (ExpiredPaymentCandidate alert : alerts) {
                RetryState state = retryStates.get(alert.id());
                if (state != null) {
                    state.lastAlertAttempt = scanTime;
                    if (sent) state.lastAlert = scanTime;
                }
            }
        }
        // 已关闭交易不再出现在扫描结果中，清理陈旧的进程内节流状态。
        retryStates.values().removeIf(state -> state.lastSeen.isBefore(scanTime.minusHours(24)));
    }

    private void process(ExpiredPaymentCandidate candidate, LocalDateTime scanTime,
            List<ExpiredPaymentCandidate> alerts) {
        RetryState state = retryStates.computeIfAbsent(candidate.id(), ignored -> new RetryState());
        state.lastSeen = scanTime;
        Duration age = Duration.between(candidate.expiresAt(), scanTime);
        if (state.lastAttempt == null || !scanTime.isBefore(state.lastAttempt.plus(retryInterval(age)))) {
            // 先记录尝试时间，远端失败也按同样频率退避。
            state.lastAttempt = scanTime;
            try {
                paymentTimeoutService.closeExpiredPayment(candidate.id());
            } catch (RuntimeException exception) {
                LOGGER.error("关闭过期支付失败，payment_id={}，错误类型={}", candidate.id(), exception.getClass().getSimpleName());
            }
            PaymentEntity current = paymentMapper.findById(candidate.id());
            if (current == null || current.getStatus() != PaymentStatus.PENDING) {
                retryStates.remove(candidate.id());
                return;
            }
        }
        if ("WECHAT".equals(candidate.paymentMethod()) && age.compareTo(ALERT_AFTER) >= 0
                && (state.lastAlert == null || !scanTime.isBefore(state.lastAlert.plus(ALERT_INTERVAL)))
                && (state.lastAlertAttempt == null || !scanTime.isBefore(state.lastAlertAttempt.plus(FAILED_ALERT_INTERVAL)))) {
            alerts.add(candidate);
        }
    }

    private Duration retryInterval(Duration age) {
        if (age.compareTo(Duration.ofMinutes(10)) < 0) return Duration.ofSeconds(30);
        if (age.compareTo(Duration.ofHours(1)) < 0) return Duration.ofMinutes(5);
        return Duration.ofMinutes(30);
    }

    /** 进程内状态用于节流；重启后可能提前重试或重复告警。 */
    private static final class RetryState {
        private LocalDateTime lastAttempt;
        private LocalDateTime lastAlert;
        private LocalDateTime lastAlertAttempt;
        private LocalDateTime lastSeen;
    }
}
