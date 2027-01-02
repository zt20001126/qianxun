package com.qianxun.homestay.modules.payment.service.impl;

import com.qianxun.homestay.common.exception.BusinessException;
import com.qianxun.homestay.modules.availability.service.AvailabilityService;
import com.qianxun.homestay.modules.booking.entity.BookingLockEntity;
import com.qianxun.homestay.modules.booking.enums.BookingLockStatus;
import com.qianxun.homestay.modules.booking.mapper.BookingLockMapper;
import com.qianxun.homestay.modules.member.mapper.MemberMapper;
import com.qianxun.homestay.modules.payment.entity.PaymentEntity;
import com.qianxun.homestay.modules.payment.enums.PaymentStatus;
import com.qianxun.homestay.modules.payment.enums.PaymentMethod;
import com.qianxun.homestay.modules.payment.mapper.PaymentMapper;
import com.qianxun.homestay.modules.payment.provider.WechatPayGateway;
import com.qianxun.homestay.modules.payment.service.PaymentTransactionService;
import com.qianxun.homestay.modules.payment.service.PaymentTimeoutService;
import com.wechat.pay.java.service.payments.model.Transaction;
import java.time.OffsetDateTime;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

/** 处理住宿交易的超时和主动关单，并协调微信侧状态确认。 */
@Service
public class PaymentTimeoutServiceImpl implements PaymentTimeoutService {

    private static final Logger LOGGER = LoggerFactory.getLogger(PaymentTimeoutServiceImpl.class);
    private static final ZoneId BUSINESS_ZONE = ZoneId.of("Asia/Shanghai");

    private final AvailabilityService availabilityService;
    private final BookingLockMapper bookingLockMapper;
    private final MemberMapper memberMapper;
    private final PaymentMapper paymentMapper;
    private final WechatPayGateway wechatPayGateway;
    private final PaymentTransactionService paymentTransactionService;
    private final TransactionTemplate transactionTemplate;

    public PaymentTimeoutServiceImpl(
            AvailabilityService availabilityService,
            BookingLockMapper bookingLockMapper,
            MemberMapper memberMapper,
            PaymentMapper paymentMapper,
            WechatPayGateway wechatPayGateway,
            PaymentTransactionService paymentTransactionService,
            PlatformTransactionManager transactionManager) {
        this.availabilityService = availabilityService;
        this.bookingLockMapper = bookingLockMapper;
        this.memberMapper = memberMapper;
        this.paymentMapper = paymentMapper;
        this.wechatPayGateway = wechatPayGateway;
        this.paymentTransactionService = paymentTransactionService;
        this.transactionTemplate = new TransactionTemplate(transactionManager);
    }

    @Override
    public void closeExpiredPayment(Long paymentId) {
        PaymentEntity wechatPayment = transactionTemplate.execute(status -> {
            PaymentEntity payment = paymentMapper.findByIdForUpdate(paymentId);
            if (payment == null || payment.getStatus() != PaymentStatus.PENDING) {
                return null;
            }
            BookingLockEntity booking = lockBooking(payment);
            if (booking.getExpiresAt().isAfter(now())) {
                return null;
            }
            return closeOrDeferToWechat(payment, booking, BookingLockStatus.EXPIRED);
        });
        finishWechatClosure(wechatPayment, BookingLockStatus.EXPIRED);
    }

    @Override
    public void closeMyPayment(Long memberId, String paymentNo) {
        PaymentEntity wechatPayment = transactionTemplate.execute(status -> {
            PaymentEntity payment = paymentMapper.findByPaymentNoForUpdate(paymentNo);
            if (payment == null) {
                throw new BusinessException(HttpStatus.NOT_FOUND, "支付交易不存在");
            }
            BookingLockEntity booking = lockBooking(payment);
            if (!memberId.equals(booking.getMemberId())) {
                throw new BusinessException(HttpStatus.NOT_FOUND, "支付交易不存在");
            }
            if (payment.getStatus() != PaymentStatus.PENDING) {
                return null;
            }
            return closeOrDeferToWechat(payment, booking, BookingLockStatus.CANCELLED);
        });
        if (!finishWechatClosure(wechatPayment, BookingLockStatus.CANCELLED)) {
            throw new BusinessException(HttpStatus.CONFLICT, "微信支付状态待确认");
        }
    }

    private BookingLockEntity lockBooking(PaymentEntity payment) {
        BookingLockEntity booking = bookingLockMapper.findByIdForUpdate(payment.getBookingId());
        if (booking == null) {
            throw new BusinessException(HttpStatus.INTERNAL_SERVER_ERROR, "支付交易关联的临时预订不存在");
        }
        return booking;
    }

    private PaymentEntity closeOrDeferToWechat(
            PaymentEntity payment, BookingLockEntity booking, BookingLockStatus closedStatus) {
        // 已向微信创建的交易须先由微信确认关闭，再进入释放库存的事务。
        if (payment.getPaymentMethod() == PaymentMethod.WECHAT && payment.getWechatPrepayId() != null) {
            return payment;
        }
        closeLocally(payment, booking, closedStatus);
        return null;
    }

    private boolean finishWechatClosure(PaymentEntity observed, BookingLockStatus closedStatus) {
        if (observed == null) {
            return true;
        }
        if (!closeWechatPayment(observed)) {
            PaymentEntity current = paymentMapper.findById(observed.getId());
            return current != null && current.getStatus() != PaymentStatus.PENDING;
        }
        transactionTemplate.executeWithoutResult(status -> {
            PaymentEntity payment = paymentMapper.findByIdForUpdate(observed.getId());
            if (payment != null && payment.getStatus() == PaymentStatus.PENDING) {
                closeLocally(payment, lockBooking(payment), closedStatus);
            }
        });
        return true;
    }

    private void closeLocally(PaymentEntity payment, BookingLockEntity booking, BookingLockStatus closedStatus) {
        if (booking.getStatus() != BookingLockStatus.PENDING) {
            // 已成功的锁房必须和支付流水保持一致，已结束的锁房不重复释放。
            if (booking.getStatus() == BookingLockStatus.PAID) {
                throw new BusinessException(HttpStatus.CONFLICT, "支付与锁房状态不一致");
            }
            paymentMapper.markClosed(payment.getId());
            return;
        }
        availabilityService.lockRoomsForUpdate(List.of(booking.getRoomId()));
        if (memberMapper.findByIdForUpdate(booking.getMemberId()) == null) {
            throw new BusinessException(HttpStatus.INTERNAL_SERVER_ERROR, "支付交易关联会员不存在");
        }

        // 支付和关单共用支付行锁，关闭支付和释放房间及积分预占一起提交。
        if (paymentMapper.markClosed(payment.getId()) != 1) {
            return;
        }
        if (bookingLockMapper.updateStatus(booking.getId(), closedStatus.name()) != 1) {
            throw new BusinessException(HttpStatus.CONFLICT, "临时预订状态已变化，请重试");
        }
    }

    /** 微信未确认关闭时保留锁房；若已支付，则先按微信通知路径结算。 */
    private boolean closeWechatPayment(PaymentEntity payment) {
        try {
            wechatPayGateway.closePayment(payment.getPaymentNo());
            return true;
        } catch (RuntimeException closeException) {
            try {
                Transaction transaction = wechatPayGateway.queryPayment(payment.getPaymentNo());
                String state = transaction.getTradeState() == null ? "" : transaction.getTradeState().name();
                if ("SUCCESS".equals(state)) {
                    paymentTransactionService.settleWechatPayment(
                            transaction.getOutTradeNo(), transaction.getTransactionId(),
                            java.math.BigDecimal.valueOf(transaction.getAmount().getTotal(), 2),
                            OffsetDateTime.parse(transaction.getSuccessTime()).atZoneSameInstant(BUSINESS_ZONE)
                                    .toLocalDateTime(),
                            transaction.getPayer() == null ? null : transaction.getPayer().getOpenid());
                    return false;
                }
                if (!"CLOSED".equals(state)) {
                    LOGGER.warn("微信支付尚未确认关闭，payment_id={}，微信状态={}", payment.getId(), state);
                }
                return "CLOSED".equals(state);
            } catch (RuntimeException queryException) {
                // 微信侧状态不明时绝不释放库存或积分预占，等待后续扫描再次对账。
                LOGGER.warn("微信支付状态未确认，payment_id={}，关单错误={}，查询或结算错误={}",
                        payment.getId(), closeException.getClass().getSimpleName(), queryException.getClass().getSimpleName());
                return false;
            }
        }
    }

    private LocalDateTime now() {
        return LocalDateTime.now(BUSINESS_ZONE);
    }
}
