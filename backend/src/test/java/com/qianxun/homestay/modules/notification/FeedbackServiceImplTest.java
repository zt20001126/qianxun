package com.qianxun.homestay.modules.notification;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import com.qianxun.homestay.common.exception.BusinessException;
import com.qianxun.homestay.modules.member.entity.MemberEntity;
import com.qianxun.homestay.modules.member.mapper.MemberMapper;
import com.qianxun.homestay.modules.notification.config.MailNotificationProperties;
import com.qianxun.homestay.modules.notification.dto.FeedbackCreateDTO;
import com.qianxun.homestay.modules.notification.service.impl.FeedbackServiceImpl;
import jakarta.mail.Session;
import jakarta.mail.internet.MimeMessage;
import java.util.Properties;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.mail.MailSendException;
import org.springframework.mail.javamail.JavaMailSender;
import org.thymeleaf.spring6.SpringTemplateEngine;
import org.thymeleaf.templateresolver.ClassLoaderTemplateResolver;

/** 验证反馈邮件的独立投递、身份、模板转义及发送失败行为。 */
class FeedbackServiceImplTest {

    private final MemberMapper members = mock(MemberMapper.class);
    private final JavaMailSender sender = mock(JavaMailSender.class);
    private final MailNotificationProperties properties = new MailNotificationProperties();
    private FeedbackServiceImpl service;

    @BeforeEach
    void setUp() {
        var resolver = new ClassLoaderTemplateResolver();
        resolver.setPrefix("templates/");
        resolver.setSuffix(".html");
        resolver.setTemplateMode("HTML");
        resolver.setCharacterEncoding("UTF-8");
        var templates = new SpringTemplateEngine();
        templates.setTemplateResolver(resolver);
        service = new FeedbackServiceImpl(members, properties, sender, templates);

        var member = new MemberEntity();
        member.setNickname("小浔");
        member.setPhone("13800138000");
        when(members.findById(1024L)).thenReturn(member);
        properties.setRecipients("first@example.test, second@example.test");
        when(sender.createMimeMessage()).thenAnswer(invocation ->
                new MimeMessage(Session.getInstance(new Properties())));
    }

    @Test
    void sendsSeparateMessagesWithFullPhoneAndEscapedMultilineContent() throws Exception {
        service.submit(1024L, new FeedbackCreateDTO("第一行\n<test> 第二行"));

        var messages = ArgumentCaptor.forClass(MimeMessage.class);
        verify(sender, times(2)).send(messages.capture());
        var sent = messages.getAllValues();
        assertThat(sent.get(0).getAllRecipients()).extracting(Object::toString).containsExactly("first@example.test");
        assertThat(sent.get(1).getAllRecipients()).extracting(Object::toString).containsExactly("second@example.test");
        for (MimeMessage message : sent) {
            assertThat(message.getSubject()).isEqualTo("【芊浔民宿】新意见反馈 · 小浔（会员 #1024）");
            assertThat(message.getContent().toString())
                    .contains("小浔", "1024", "13800138000", "北京时间", "第一行</span><br><span>&lt;test&gt; 第二行")
                    .doesNotContain("<test>", "138****8000");
        }
    }

    @Test
    void stillAttemptsSecondAddressWhenFirstFails() {
        doThrow(new MailSendException("unavailable")).doNothing().when(sender).send(any(MimeMessage.class));
        assertThatThrownBy(() -> service.submit(1024L, new FeedbackCreateDTO("建议")))
                .isInstanceOf(BusinessException.class).hasMessageContaining("部分邮箱");
        verify(sender, times(2)).send(any(MimeMessage.class));
    }

    @Test
    void refusesToReportSuccessWithoutRecipients() {
        properties.setRecipients("");
        assertThatThrownBy(() -> service.submit(1024L, new FeedbackCreateDTO("建议")))
                .isInstanceOf(BusinessException.class).hasMessageContaining("发送失败");
        verifyNoInteractions(sender);
    }

    @Test
    void refusesToSendWhenMemberIsMissing() {
        assertThatThrownBy(() -> service.submit(2L, new FeedbackCreateDTO("建议")))
                .isInstanceOf(BusinessException.class).hasMessage("会员不存在");
        verifyNoInteractions(sender);
    }
}
