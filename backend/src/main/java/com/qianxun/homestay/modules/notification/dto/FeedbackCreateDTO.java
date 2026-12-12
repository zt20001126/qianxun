package com.qianxun.homestay.modules.notification.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/** 小程序意见反馈请求，会员身份由服务端认证取得。 */
public record FeedbackCreateDTO(
        /** 会员填写的反馈正文，保留原始换行。 */
        @NotBlank(message = "请输入反馈内容")
        @Size(max = MAX_CONTENT_LENGTH, message = "反馈内容不能超过 {max} 字")
        String content) {

    private static final int MAX_CONTENT_LENGTH = 1000;
}
