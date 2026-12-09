package com.qianxun.homestay.common.security;

import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.assertj.core.api.Assertions.assertThat;

import com.qianxun.homestay.common.security.service.impl.JwtServiceImpl;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.io.Decoders;
import io.jsonwebtoken.security.Keys;
import java.time.Duration;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.boot.env.YamlPropertySourceLoader;
import org.springframework.core.io.ClassPathResource;
import org.springframework.util.PropertyPlaceholderHelper;

/** 验证错误的 JWT 签名密钥能在启动时得到明确的配置提示。 */
class JwtServiceImplTest {

    /** 校验默认配置实际签发 90 天的会员和管理员令牌。 */
    @Test
    void defaultConfigurationIssuesNinetyDayMemberToken() throws Exception {
        var properties = new YamlPropertySourceLoader().load("application", new ClassPathResource("application.yml")).getFirst();
        var placeholders = new PropertyPlaceholderHelper("${", "}", ":", false);
        String member = placeholders.replacePlaceholders((String) properties.getProperty("app.jwt.member-expiration-seconds"), key -> null);
        String admin = placeholders.replacePlaceholders((String) properties.getProperty("app.jwt.admin-expiration-seconds"), key -> null);
        String secret = "MDEyMzQ1Njc4OWFiY2RlZjAxMjM0NTY3ODlhYmNkZWY=";
        var service = new JwtServiceImpl(secret, Long.parseLong(member), Long.parseLong(admin));
        var parser = Jwts.parser().verifyWith(Keys.hmacShaKeyFor(Decoders.BASE64.decode(secret))).build();
        var memberClaims = parser.parseSignedClaims(service.issueMemberToken(1L)).getPayload();
        var adminClaims = parser.parseSignedClaims(service.issueAdminToken(1L)).getPayload();
        assertThat(Duration.between(memberClaims.getIssuedAt().toInstant(), memberClaims.getExpiration().toInstant()))
                .isEqualTo(Duration.ofDays(90));
        assertThat(service.getMemberExpirationSeconds()).isEqualTo(Duration.ofDays(90).toSeconds());
        assertThat(Duration.between(adminClaims.getIssuedAt().toInstant(), adminClaims.getExpiration().toInstant()))
                .isEqualTo(Duration.ofDays(90));
    }

    @ParameterizedTest
    @ValueSource(strings = {"", "YQ==", "YWJ!ZA=="})
    void rejectsInvalidSigningKeyWithConfigurationName(String secret) {
        assertThatThrownBy(() -> new JwtServiceImpl(secret, 3600, 3600))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("JWT_SECRET");
    }
}
