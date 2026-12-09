package com.qianxun.homestay.modules.auth;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.qianxun.homestay.common.exception.BusinessException;
import com.qianxun.homestay.common.security.service.JwtService;
import com.qianxun.homestay.modules.auth.domain.VerifiedWechatIdentity;
import com.qianxun.homestay.modules.auth.service.WechatIdentityService;
import com.qianxun.homestay.modules.storage.service.CosStorageService;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.time.Duration;
import java.util.Base64;
import java.util.List;
import java.util.concurrent.Callable;
import java.util.concurrent.Executors;
import javax.imageio.ImageIO;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.testcontainers.containers.MySQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.io.Decoders;
import io.jsonwebtoken.security.Keys;
import java.time.Instant;
import java.util.Date;

/**
 * 使用真实 MySQL 8 验证四个认证接口、会员手机号去重和角色隔离。
 */
@Testcontainers(disabledWithoutDocker = true)
@SpringBootTest(properties = {
        "app.jwt.secret=MDEyMzQ1Njc4OWFiY2RlZjAxMjM0NTY3ODlhYmNkZWY=",
        "app.jwt.member-expiration-seconds=7776000",
        "app.jwt.admin-expiration-seconds=7776000",
        "app.auth.default-avatar=/assets/avatar-default.png"
})
@AutoConfigureMockMvc
class AuthApiIntegrationTest {

    private static final String MEMBER_PHONE = "13800000000";
    private static final String ADMIN_USERNAME = "stage-one-admin";
    private static final String ADMIN_PASSWORD = "test-password-2026";
    private static final String PROFILE_PATH = "/api/app/members/me";
    private static final String AVATAR_URL = "https://cos.example.test/signed-avatar.png";

    @Container
    private static final MySQLContainer<?> MYSQL = new MySQLContainer<>("mysql:8.0")
            .withDatabaseName("qianxun_auth_test")
            .withUsername("qianxun")
            .withPassword("qianxun-test-password");

    @Autowired
    private MockMvc mockMvc;
    @Autowired
    private ObjectMapper objectMapper;
    @Autowired
    private JdbcTemplate jdbcTemplate;
    @Autowired
    private PasswordEncoder passwordEncoder;
    @Autowired
    private JwtService jwtService;
    @MockitoBean
    private WechatIdentityService wechatIdentityService;
    @MockitoBean
    private CosStorageService cosStorageService;

    @DynamicPropertySource
    static void registerDatabaseProperties(DynamicPropertyRegistry registry) {
        registry.add("spring.datasource.url", MYSQL::getJdbcUrl);
        registry.add("spring.datasource.username", MYSQL::getUsername);
        registry.add("spring.datasource.password", MYSQL::getPassword);
    }

    @BeforeEach
    void clearAuthenticationRows() {
        jdbcTemplate.update("DELETE FROM admin");
        jdbcTemplate.update("DELETE FROM members");
        org.mockito.Mockito.when(wechatIdentityService.verifyLoginCredentials(
                org.mockito.ArgumentMatchers.anyString(), org.mockito.ArgumentMatchers.anyString()))
                .thenAnswer(invocation -> new VerifiedWechatIdentity(
                        invocation.getArgument(1), "openid-" + invocation.getArgument(1)));
    }

    @Test
    void appLoginCreatesOneMemberAndAppMeReturnsCurrentMember() throws Exception {
        String loginResponse = mockMvc.perform(post("/api/app/auth/login")
                        .contentType("application/json")
                        .content(loginRequest(MEMBER_PHONE)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.code").value(200))
                .andExpect(jsonPath("$.data.expires_in").value(7776000))
                .andExpect(jsonPath("$.data.member.phone").value(MEMBER_PHONE))
                .andExpect(jsonPath("$.data.member.nickname").value("0000"))
                .andExpect(jsonPath("$.data.member.avatar").value("/assets/avatar-default.png"))
                .andReturn().getResponse().getContentAsString();

        JsonNode loginData = objectMapper.readTree(loginResponse).path("data");
        String memberToken = loginData.path("token").asText();
        long memberId = loginData.path("member").path("id").asLong();
        assertThat(jdbcTemplate.queryForObject("SELECT COUNT(*) FROM members WHERE phone = ?", Integer.class,
                MEMBER_PHONE)).isEqualTo(1);

        mockMvc.perform(get("/api/app/auth/me").header("Authorization", "Bearer " + memberToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.id").value(memberId))
                .andExpect(jsonPath("$.data.points").value(0));

        mockMvc.perform(get("/api/app/auth/me"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value(401));

        mockMvc.perform(get("/api/admin/auth/me").header("Authorization", "Bearer " + memberToken))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value(403));
    }

    @Test
    void wechatLoginReusesMemberAndFillsMissingProfile() throws Exception {
        jdbcTemplate.update("INSERT INTO members (phone, nickname, avatar, points, growth_points) VALUES (?, ?, ?, ?, ?)",
                MEMBER_PHONE, "", null, 375, 920);
        long originalId = jdbcTemplate.queryForObject("SELECT id FROM members WHERE phone = ?", Long.class,
                MEMBER_PHONE);

        mockMvc.perform(post("/api/app/auth/login")
                        .contentType("application/json")
                        .content(loginRequest(MEMBER_PHONE)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.member.id").value(originalId))
                .andExpect(jsonPath("$.data.member.nickname").value("0000"))
                .andExpect(jsonPath("$.data.member.avatar").value("/assets/avatar-default.png"));

        assertThat(jdbcTemplate.queryForObject("SELECT COUNT(*) FROM members WHERE phone = ?", Integer.class,
                MEMBER_PHONE)).isEqualTo(1);
        assertThat(jdbcTemplate.queryForObject("SELECT points FROM members WHERE id = ?", Integer.class,
                originalId)).isEqualTo(375);
        assertThat(jdbcTemplate.queryForObject("SELECT growth_points FROM members WHERE id = ?", Integer.class,
                originalId)).isEqualTo(920);
        assertThat(jdbcTemplate.queryForObject("SELECT openid FROM members WHERE id = ?", String.class,
                originalId)).isEqualTo("openid-" + MEMBER_PHONE);
    }

    @Test
    void savesProfileAndRetainsItAcrossBothLoginMethods() throws Exception {
        JsonNode login = loginByPhone();
        long memberId = login.path("member").path("id").asLong();
        String token = "Bearer " + login.path("token").asText();
        when(cosStorageService.signedReadUrl(anyString(), eq(Duration.ofHours(1)))).thenReturn(AVATAR_URL);
        String body = objectMapper.createObjectNode().put("nickname", "  水乡旅人  ")
                .put("avatar_base64", pngAvatar()).toString();

        mockMvc.perform(put(PROFILE_PATH).header("Authorization", token).contentType("application/json").content(body))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.nickname").value("水乡旅人"))
                .andExpect(jsonPath("$.data.avatar").value(AVATAR_URL))
                .andExpect(jsonPath("$.data.phone").value("138****0000"));

        String stored = jdbcTemplate.queryForObject("SELECT avatar FROM members WHERE id = ?", String.class, memberId);
        assertThat(stored).matches("cos://members/avatars/" + memberId + "/[0-9a-f]{64}\\.png");
        verify(cosStorageService).upload(eq(stored.substring("cos://".length())), any(), anyLong(), eq("image/png"));

        mockMvc.perform(put(PROFILE_PATH).header("Authorization", token).contentType("application/json")
                        .content("{\"nickname\":\"南浔访客\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.avatar").value(AVATAR_URL));
        mockMvc.perform(get(PROFILE_PATH).header("Authorization", token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.nickname").value("南浔访客"))
                .andExpect(jsonPath("$.data.avatar").value(AVATAR_URL));

        JsonNode phoneProfile = loginByPhone().path("member");
        assertThat(phoneProfile.path("nickname").asText()).isEqualTo("南浔访客");
        assertThat(phoneProfile.path("avatar").asText()).isEqualTo(AVATAR_URL);
        mockMvc.perform(post("/api/app/auth/login").contentType("application/json").content(loginRequest(MEMBER_PHONE)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.member.nickname").value("南浔访客"))
                .andExpect(jsonPath("$.data.member.avatar").value(AVATAR_URL));
    }

    @Test
    void profileUpdateUsesOnlyTheAuthenticatedMemberAndRejectsInvalidRequests() throws Exception {
        JsonNode login = loginByPhone();
        String token = "Bearer " + login.path("token").asText();
        jdbcTemplate.update("INSERT INTO members (phone, nickname) VALUES (?, ?)", "13800001234", "其他会员");
        long otherId = jdbcTemplate.queryForObject("SELECT id FROM members WHERE phone = '13800001234'", Long.class);
        String profile = objectMapper.createObjectNode().put("nickname", "当前会员").put("id", otherId)
                .put("member_id", otherId).put("points", 999).put("avatar", "https://example.invalid").toString();

        mockMvc.perform(put(PROFILE_PATH).contentType("application/json").content(profile))
                .andExpect(status().isUnauthorized());
        mockMvc.perform(put(PROFILE_PATH).header("Authorization", "Bearer " + jwtService.issueAdminToken(1L))
                        .contentType("application/json").content(profile))
                .andExpect(status().isForbidden());
        mockMvc.perform(put(PROFILE_PATH).header("Authorization", token)
                        .contentType("application/json").content(profile))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.nickname").value("当前会员"))
                .andExpect(jsonPath("$.data.points").value(0))
                .andExpect(jsonPath("$.data.avatar").value("/assets/avatar-default.png"));
        assertThat(jdbcTemplate.queryForObject("SELECT nickname FROM members WHERE id = ?", String.class, otherId))
                .isEqualTo("其他会员");

        for (String invalidBody : List.of("{\"nickname\":\" \"}", "{\"nickname\":\"" + "a".repeat(81) + "\"}",
                "{\"nickname\":\"测试\",\"avatar_base64\":\"not an image\"}",
                "{\"nickname\":\"测试\",\"avatar_base64\":\"YQ==\"}")) {
            mockMvc.perform(put(PROFILE_PATH).header("Authorization", token)
                            .contentType("application/json").content(invalidBody))
                    .andExpect(status().isBadRequest());
        }
    }

    @Test
    void avatarUploadFailureLeavesProfileIntact() throws Exception {
        String token = "Bearer " + loginByPhone().path("token").asText();
        doThrow(new BusinessException(HttpStatus.BAD_GATEWAY, "腾讯云 COS 上传失败"))
                .when(cosStorageService).upload(anyString(), any(), anyLong(), anyString());
        String body = objectMapper.createObjectNode().put("nickname", "新昵称").put("avatar_base64", pngAvatar())
                .toString();

        mockMvc.perform(put(PROFILE_PATH).header("Authorization", token).contentType("application/json").content(body))
                .andExpect(status().isBadGateway());
        mockMvc.perform(get(PROFILE_PATH).header("Authorization", token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.nickname").value("0000"))
                .andExpect(jsonPath("$.data.avatar").value("/assets/avatar-default.png"));
    }

    private JsonNode loginByPhone() throws Exception {
        String response = mockMvc.perform(post("/api/app/auth/phone-login").contentType("application/json")
                        .content("{\"phone\":\"" + MEMBER_PHONE + "\"}"))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        return objectMapper.readTree(response).path("data");
    }

    private String pngAvatar() throws Exception {
        var output = new ByteArrayOutputStream();
        ImageIO.write(new BufferedImage(16, 16, BufferedImage.TYPE_INT_RGB), "png", output);
        return Base64.getEncoder().encodeToString(output.toByteArray());
    }

    @Test
    void rejectsAConflictingOpenIdAndKeepsExistingMemberData() throws Exception {
        jdbcTemplate.update("INSERT INTO members (phone, openid, points, growth_points) VALUES (?, ?, ?, ?)",
                MEMBER_PHONE, "previous-openid", 240, 610);
        org.mockito.Mockito.when(wechatIdentityService.verifyLoginCredentials(
                org.mockito.ArgumentMatchers.anyString(), org.mockito.ArgumentMatchers.anyString()))
                .thenReturn(new VerifiedWechatIdentity(MEMBER_PHONE, "new-openid"));

        mockMvc.perform(post("/api/app/auth/login")
                        .contentType("application/json")
                        .content(loginRequest(MEMBER_PHONE)))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.message").value("账号绑定信息存在冲突，请联系管理员处理"));

        assertThat(jdbcTemplate.queryForObject("SELECT openid FROM members WHERE phone = ?", String.class,
                MEMBER_PHONE)).isEqualTo("previous-openid");
        assertThat(jdbcTemplate.queryForObject("SELECT points FROM members WHERE phone = ?", Integer.class,
                MEMBER_PHONE)).isEqualTo(240);
    }

    @Test
    void phoneOnlyLoginCreatesMemberAndIssuesMemberToken() throws Exception {
        String response = mockMvc.perform(post("/api/app/auth/phone-login")
                        .contentType("application/json")
                        .content("{\"phone\":\"" + MEMBER_PHONE + "\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.expires_in").value(7776000))
                .andExpect(jsonPath("$.data.member.phone").value(MEMBER_PHONE))
                .andExpect(jsonPath("$.data.member.nickname").value("0000"))
                .andReturn().getResponse().getContentAsString();

        String token = objectMapper.readTree(response).path("data").path("token").asText();
        mockMvc.perform(get("/api/app/auth/me").header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.phone").value(MEMBER_PHONE));
        assertThat(jdbcTemplate.queryForObject("SELECT COUNT(*) FROM members WHERE phone = ?", Integer.class,
                MEMBER_PHONE)).isEqualTo(1);
    }

    @Test
    void phoneOnlyLoginReusesExistingMemberWithoutChangingPoints() throws Exception {
        jdbcTemplate.update("INSERT INTO members (phone, openid, nickname, avatar, points, growth_points) " +
                        "VALUES (?, ?, ?, ?, ?, ?)",
                MEMBER_PHONE, "existing-openid", "旧昵称", "old-avatar", 325, 870);
        long existingId = jdbcTemplate.queryForObject("SELECT id FROM members WHERE phone = ?", Long.class,
                MEMBER_PHONE);

        mockMvc.perform(post("/api/app/auth/phone-login")
                        .contentType("application/json")
                        .content("{\"phone\":\"" + MEMBER_PHONE + "\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.member.id").value(existingId))
                .andExpect(jsonPath("$.data.member.points").value(325));

        assertThat(jdbcTemplate.queryForObject("SELECT openid FROM members WHERE id = ?", String.class, existingId))
                .isEqualTo("existing-openid");
    }

    @Test
    void phoneOnlyLoginRejectsInvalidPhone() throws Exception {
        mockMvc.perform(post("/api/app/auth/phone-login")
                        .contentType("application/json")
                        .content("{\"phone\":\"123\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value(400));
    }

    @Test
    void rejectsMemberTokensIssuedBeforeWechatLoginCutover() throws Exception {
        Instant now = Instant.now();
        String oldToken = Jwts.builder().subject("1").claim("member_id", 1L).claim("role", "MEMBER")
                .issuedAt(Date.from(now)).expiration(Date.from(now.plusSeconds(600)))
                .signWith(Keys.hmacShaKeyFor(Decoders.BASE64.decode(
                        "MDEyMzQ1Njc4OWFiY2RlZjAxMjM0NTY3ODlhYmNkZWY=")))
                .compact();

        mockMvc.perform(get("/api/app/auth/me").header("Authorization", "Bearer " + oldToken))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void simultaneousFirstLoginCreatesOnlyOneMember() throws Exception {
        var executor = Executors.newFixedThreadPool(8);
        try {
            List<Callable<Long>> loginCalls = java.util.stream.IntStream.range(0, 8)
                    .<Callable<Long>>mapToObj(index -> () -> {
                        String response = mockMvc.perform(post("/api/app/auth/login")
                                        .contentType("application/json")
                                        .content(loginRequest(MEMBER_PHONE)))
                                .andExpect(status().isOk())
                                .andReturn().getResponse().getContentAsString();
                        return objectMapper.readTree(response).path("data").path("member").path("id").asLong();
                    })
                    .toList();
            var results = executor.invokeAll(loginCalls);
            List<Long> memberIds = results.stream().map(future -> {
                try {
                    return future.get();
                } catch (Exception exception) {
                    throw new IllegalStateException("Concurrent login request failed", exception);
                }
            }).toList();

            assertThat(memberIds).containsOnly(memberIds.getFirst());
            assertThat(jdbcTemplate.queryForObject("SELECT COUNT(*) FROM members WHERE phone = ?", Integer.class,
                    MEMBER_PHONE)).isEqualTo(1);
        } finally {
            executor.shutdownNow();
        }
    }

    @Test
    void adminLoginChecksBcryptAndKeepsAdminTokenOutOfMemberArea() throws Exception {
        jdbcTemplate.update("INSERT INTO admin (username, password_hash, enabled) VALUES (?, ?, 1)",
                ADMIN_USERNAME, passwordEncoder.encode(ADMIN_PASSWORD));

        mockMvc.perform(post("/api/admin/auth/login")
                        .contentType("application/json")
                        .content("{\"username\":\"" + ADMIN_USERNAME + "\",\"password\":\"wrong\"}"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value(401));

        String loginResponse = mockMvc.perform(post("/api/admin/auth/login")
                        .contentType("application/json")
                        .content("{\"username\":\"" + ADMIN_USERNAME + "\",\"password\":\""
                                + ADMIN_PASSWORD + "\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.admin.username").value(ADMIN_USERNAME))
                .andExpect(jsonPath("$.data.admin.password_hash").doesNotExist())
                .andReturn().getResponse().getContentAsString();

        String adminToken = objectMapper.readTree(loginResponse).path("data").path("token").asText();
        mockMvc.perform(get("/api/admin/auth/me").header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.username").value(ADMIN_USERNAME));

        mockMvc.perform(get("/api/app/auth/me").header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value(403));
    }

    @Test
    void loginRejectsLegacyPhoneOnlyRequestAndUnauthenticatedAdminMe() throws Exception {
        mockMvc.perform(post("/api/app/auth/login")
                        .contentType("application/json")
                        .content("{\"phone\":\"" + MEMBER_PHONE + "\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value(400));

        mockMvc.perform(get("/api/admin/auth/me"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value(401));
    }

    private String loginRequest(String phone) {
        return "{\"login_code\":\"test-login-code\",\"phone_code\":\"" + phone + "\"}";
    }
}
