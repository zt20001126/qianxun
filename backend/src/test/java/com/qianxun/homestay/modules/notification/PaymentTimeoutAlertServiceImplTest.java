package com.qianxun.homestay.modules.notification;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.qianxun.homestay.modules.notification.config.MailNotificationProperties;
import com.qianxun.homestay.modules.notification.service.impl.PaymentTimeoutAlertServiceImpl;
import com.qianxun.homestay.modules.payment.entity.ExpiredPaymentCandidate;
import jakarta.mail.Session;
import jakarta.mail.internet.MimeMessage;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Properties;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.mail.MailSendException;
import org.springframework.mail.javamail.JavaMailSender;

/** 验证管理员告警内容、收件人和邮件故障处理。 */
class PaymentTimeoutAlertServiceImplTest {
    @Test
    void sendsPrivacyPreservingDigestToConfiguredRecipients() throws Exception {
        JavaMailSender sender = mock(JavaMailSender.class);
        when(sender.createMimeMessage()).thenAnswer(call -> new MimeMessage(Session.getInstance(new Properties())));
        MailNotificationProperties config = new MailNotificationProperties();
        config.setRecipients("one@example.test,two@example.test");
        var service = new PaymentTimeoutAlertServiceImpl(config, sender);
        var expires = LocalDateTime.of(2027, 1, 1, 12, 0);
        var item = new ExpiredPaymentCandidate(1L, "PAY-001", "204", LocalDate.of(2027, 1, 10),
                LocalDate.of(2027, 1, 11), expires, "WECHAT");

        assertThat(service.send(List.of(item), expires.plusMinutes(10))).isTrue();
        var messages = ArgumentCaptor.forClass(MimeMessage.class);
        verify(sender, times(2)).send(messages.capture());
        for (MimeMessage message : messages.getAllValues()) {
            assertThat(message.getContent().toString()).contains("PAY-001", "204", "2027-01-10", "10 分钟");
        }
        doThrow(new MailSendException("test")).when(sender).send(any(MimeMessage.class));
        assertThat(service.send(List.of(item), expires.plusMinutes(15))).isFalse();
        config.setRecipients("");
        assertThat(service.send(List.of(item), expires.plusMinutes(15))).isFalse();
    }
}
