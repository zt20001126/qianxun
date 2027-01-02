package com.qianxun.homestay.modules.payment.entity;

import java.time.LocalDate;
import java.time.LocalDateTime;

/** 过期待支付交易的重试和管理员告警所需资料。 */
public record ExpiredPaymentCandidate(
        Long id, String paymentNo, String roomNumber,
        LocalDate checkIn, LocalDate checkOut, LocalDateTime expiresAt, String paymentMethod) {
}
