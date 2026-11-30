package com.qianxun.homestay.modules.member.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/** 当前会员保存昵称和可选头像的请求。 */
public record MemberProfileUpdateDTO(
        /** 用户填写的昵称，保存时去掉首尾空白。 */
        @NotBlank(message = "请输入昵称")
        @Size(max = 80, message = "昵称不能超过 80 个字符")
        String nickname,
        /** 可选的标准 Base64 图片内容，省略时保留头像。 */
        @Size(max = MAX_AVATAR_BASE64_LENGTH, message = "头像图片不能超过 512 KB")
        String avatarBase64
) {
    public static final int MAX_AVATAR_BYTES = 512 * 1024;
    private static final int MAX_AVATAR_BASE64_LENGTH = ((MAX_AVATAR_BYTES + 2) / 3) * 4;
}
