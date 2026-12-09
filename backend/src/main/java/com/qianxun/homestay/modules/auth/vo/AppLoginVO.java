package com.qianxun.homestay.modules.auth.vo;

/**
 * A01/A05 小程序会员登录成功响应数据。
 */
public record AppLoginVO(
        /** 会员 JWT。 */
        String token,
        /** 会员 JWT 有效秒数，默认 90 天，以部署配置为准。 */
        Long expiresIn,
        /** 当前会员资料。 */
        MemberVO member) {
}
