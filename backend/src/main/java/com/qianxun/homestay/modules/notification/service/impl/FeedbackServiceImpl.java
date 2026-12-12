package com.qianxun.homestay.modules.notification.service.impl;

import com.qianxun.homestay.common.exception.BusinessException;
import com.qianxun.homestay.modules.member.entity.MemberEntity;
import com.qianxun.homestay.modules.member.mapper.MemberMapper;
import com.qianxun.homestay.modules.notification.config.MailNotificationProperties;
import com.qianxun.homestay.modules.notification.dto.FeedbackCreateDTO;
import com.qianxun.homestay.modules.notification.service.FeedbackService;
import jakarta.mail.MessagingException;
import java.io.UnsupportedEncodingException;
import java.nio.charset.StandardCharsets;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.stream.Collectors;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.mail.MailException;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.stereotype.Service;
import org.thymeleaf.context.Context;
import org.thymeleaf.exceptions.TemplateEngineException;
import org.thymeleaf.spring6.SpringTemplateEngine;

/** 查询反馈提交人的会员资料，渲染并发送意见反馈邮件。 */
@Service
public class FeedbackServiceImpl implements FeedbackService {

    private static final Logger LOGGER = LoggerFactory.getLogger(FeedbackServiceImpl.class);
    private static final ZoneId BUSINESS_ZONE = ZoneId.of("Asia/Shanghai");
    private static final DateTimeFormatter TIME_FORMAT = DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm");
    private static final String TEMPLATE = "mail/member-feedback";
    private static final String SUBJECT_FORMAT = "【芊浔民宿】新意见反馈 · %s（会员 #%d）";
    private static final String SEND_FAILED = "反馈发送失败，请稍后重试";

    private final MemberMapper memberMapper;
    private final MailNotificationProperties properties;
    private final JavaMailSender mailSender;
    private final SpringTemplateEngine templates;

    public FeedbackServiceImpl(MemberMapper memberMapper, MailNotificationProperties properties,
            JavaMailSender mailSender, SpringTemplateEngine templates) {
        this.memberMapper = memberMapper;
        this.properties = properties;
        this.mailSender = mailSender;
        this.templates = templates;
    }

    @Override
    public void submit(Long memberId, FeedbackCreateDTO request) {
        // 从会员表读取完整手机号，避免使用小程序展示的脱敏号码或请求提供的身份信息。
        MemberEntity member = memberMapper.findById(memberId);
        if (member == null) {
            throw new BusinessException(HttpStatus.NOT_FOUND, "会员不存在");
        }
        List<String> recipients = properties.recipientList();
        if (recipients.isEmpty()) {
            LOGGER.warn("意见反馈邮件未配置收件人，memberId={}", memberId);
            throw new BusinessException(HttpStatus.INTERNAL_SERVER_ERROR, SEND_FAILED);
        }

        String nickname = member.getNickname() == null || member.getNickname().isBlank()
                ? "会员" : member.getNickname();
        String subject = SUBJECT_FORMAT.formatted(nickname.lines().collect(Collectors.joining(" ")), memberId);
        Context context = new Context();
        context.setVariable("contentLines", request.content().split("\\R", -1));
        context.setVariable("nickname", nickname);
        context.setVariable("memberId", memberId);
        context.setVariable("phone", member.getPhone());
        context.setVariable("submittedAt", TIME_FORMAT.format(LocalDateTime.now(BUSINESS_ZONE)));
        String html;
        try {
            html = templates.process(TEMPLATE, context);
        } catch (TemplateEngineException exception) {
            LOGGER.error("意见反馈邮件渲染失败，memberId={}，errorType={}",
                    memberId, exception.getClass().getSimpleName());
            throw new BusinessException(HttpStatus.INTERNAL_SERVER_ERROR, SEND_FAILED);
        }

        // 分别投递，各收件人地址独立。即使单个地址失败，也继续尝试其余地址。
        int delivered = 0;
        for (String recipient : recipients) {
            try {
                sendMail(recipient, subject, html);
                delivered++;
            } catch (MailException | MessagingException | UnsupportedEncodingException exception) {
                LOGGER.warn("意见反馈邮件投递失败，memberId={}，errorType={}",
                        memberId, exception.getClass().getSimpleName());
            }
        }
        if (delivered != recipients.size()) {
            String message = delivered == 0 ? SEND_FAILED : "反馈已发送至部分邮箱，请勿重复提交";
            throw new BusinessException(HttpStatus.INTERNAL_SERVER_ERROR, message);
        }
    }

    private void sendMail(String recipient, String subject, String html)
            throws MessagingException, UnsupportedEncodingException {
        var message = mailSender.createMimeMessage();
        var helper = new MimeMessageHelper(message, StandardCharsets.UTF_8.name());
        if (!properties.getFromEmail().isBlank()) {
            helper.setFrom(properties.getFromEmail(), properties.getSenderName());
        }
        helper.setTo(recipient);
        helper.setSubject(subject);
        helper.setText(html, true);
        mailSender.send(message);
    }
}
