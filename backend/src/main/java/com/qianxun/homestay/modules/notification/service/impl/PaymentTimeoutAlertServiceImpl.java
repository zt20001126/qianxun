package com.qianxun.homestay.modules.notification.service.impl;

import com.qianxun.homestay.modules.notification.config.MailNotificationProperties;
import com.qianxun.homestay.modules.notification.service.PaymentTimeoutAlertService;
import com.qianxun.homestay.modules.payment.entity.ExpiredPaymentCandidate;
import java.time.Duration;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.List;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.stereotype.Service;

/** 使用管理员现有邮箱发送住宿微信交易状态异常汇总。 */
@Service
public class PaymentTimeoutAlertServiceImpl implements PaymentTimeoutAlertService {
    private static final Logger LOGGER = LoggerFactory.getLogger(PaymentTimeoutAlertServiceImpl.class);
    private static final DateTimeFormatter FORMAT = DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm:ss");
    private final MailNotificationProperties properties;
    private final JavaMailSender sender;

    public PaymentTimeoutAlertServiceImpl(MailNotificationProperties properties, JavaMailSender sender) {
        this.properties = properties;
        this.sender = sender;
    }

    @Override
    public boolean send(List<ExpiredPaymentCandidate> candidates, LocalDateTime now) {
        if (candidates.isEmpty()) return true;
        if (properties.recipientList().isEmpty()) {
            LOGGER.warn("微信支付异常提醒未配置管理员收件人，交易数={}", candidates.size());
            return false;
        }
        StringBuilder body = new StringBuilder("以下住宿微信交易超时后状态仍待确认，请核对微信交易状态。\n\n");
        for (ExpiredPaymentCandidate item : candidates) {
            body.append("支付单号：").append(item.paymentNo()).append("；房号：").append(item.roomNumber())
                    .append("；入住：").append(item.checkIn()).append("；退房：").append(item.checkOut())
                    .append("；到期时间：").append(FORMAT.format(item.expiresAt()))
                    .append("；等待：").append(Math.max(0, Duration.between(item.expiresAt(), now).toMinutes()))
                    .append(" 分钟\n");
        }
        boolean success = true;
        for (String recipient : properties.recipientList()) {
            try {
                var message = sender.createMimeMessage();
                var helper = new MimeMessageHelper(message, "UTF-8");
                if (!properties.getFromEmail().isBlank()) helper.setFrom(properties.getFromEmail(), properties.getSenderName());
                helper.setTo(recipient);
                helper.setSubject("[芊浔民宿] 微信支付状态待确认");
                helper.setText(body.toString(), false);
                sender.send(message);
            } catch (Exception exception) {
                success = false;
                LOGGER.error("微信支付异常提醒发送失败，交易数={}，错误类型={}", candidates.size(), exception.getClass().getSimpleName());
            }
        }
        return success;
    }
}
