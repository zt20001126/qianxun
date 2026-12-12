package com.qianxun.homestay.modules.notification.service;

import com.qianxun.homestay.modules.notification.dto.FeedbackCreateDTO;

/** 小程序意见反馈服务。 */
public interface FeedbackService {

    /**
     * 使用会员资料向配置的收件人发送意见反馈邮件。
     *
     * @param memberId 当前登录会员 ID
     * @param request 反馈内容
     */
    void submit(Long memberId, FeedbackCreateDTO request);
}
