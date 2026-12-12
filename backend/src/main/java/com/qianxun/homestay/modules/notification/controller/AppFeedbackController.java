package com.qianxun.homestay.modules.notification.controller;

import com.qianxun.homestay.common.api.ApiResponse;
import com.qianxun.homestay.common.security.AuthPrincipal;
import com.qianxun.homestay.modules.notification.dto.FeedbackCreateDTO;
import com.qianxun.homestay.modules.notification.service.FeedbackService;
import jakarta.validation.Valid;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

/** 接收小程序登录会员提交的意见反馈。 */
@RestController
public class AppFeedbackController {

    private final FeedbackService feedbackService;

    public AppFeedbackController(FeedbackService feedbackService) {
        this.feedbackService = feedbackService;
    }

    /** 以当前会员的身份提交反馈并发送邮件。 */
    @PostMapping("/api/app/feedback")
    public ApiResponse<Void> submit(@AuthenticationPrincipal AuthPrincipal principal,
            @Valid @RequestBody FeedbackCreateDTO request) {
        feedbackService.submit(principal.id(), request);
        return ApiResponse.success(null);
    }
}
