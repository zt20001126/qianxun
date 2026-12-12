package com.qianxun.homestay.modules.notification;

import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.qianxun.homestay.common.security.AuthPrincipal;
import com.qianxun.homestay.common.security.SecurityConfig;
import com.qianxun.homestay.common.security.UserRole;
import com.qianxun.homestay.common.security.service.JwtService;
import com.qianxun.homestay.modules.notification.controller.AppFeedbackController;
import com.qianxun.homestay.modules.notification.dto.FeedbackCreateDTO;
import com.qianxun.homestay.modules.notification.service.FeedbackService;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

/** 验证反馈接口在项目安全链下的角色隔离、参数校验和会员身份来源。 */
@WebMvcTest(AppFeedbackController.class)
@Import(SecurityConfig.class)
class AppFeedbackControllerTest {

    private static final String PATH = "/api/app/feedback";

    @Autowired
    private MockMvc mvc;
    @MockitoBean
    private JwtService jwtService;
    @MockitoBean
    private FeedbackService service;

    @Test
    void usesAuthenticatedMemberAndIgnoresIdentityInBody() throws Exception {
        when(jwtService.parse("member")).thenReturn(new AuthPrincipal(1024L, UserRole.MEMBER));
        mvc.perform(post(PATH).header("Authorization", "Bearer member").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"content\":\"建议\",\"member_id\":2,\"phone\":\"13900000000\"}"))
                .andExpect(status().isOk());
        verify(service).submit(1024L, new FeedbackCreateDTO("建议"));
    }

    @Test
    void rejectsUnauthenticatedAndAdminRequests() throws Exception {
        when(jwtService.parse("admin")).thenReturn(new AuthPrincipal(1L, UserRole.ADMIN));
        mvc.perform(post(PATH)).andExpect(status().isUnauthorized());
        mvc.perform(post(PATH).header("Authorization", "Bearer admin")).andExpect(status().isForbidden());
        verifyNoInteractions(service);
    }

    @ParameterizedTest
    @ValueSource(strings = {"blank", "long", "missing"})
    void rejectsInvalidFeedback(String form) throws Exception {
        when(jwtService.parse("member")).thenReturn(new AuthPrincipal(1024L, UserRole.MEMBER));
        String body = switch (form) {
            case "blank" -> "{\"content\":\"   \"}";
            case "long" -> "{\"content\":\"" + "字".repeat(1001) + "\"}";
            default -> "{}";
        };
        mvc.perform(post(PATH).header("Authorization", "Bearer member")
                        .contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isBadRequest());
        verifyNoInteractions(service);
    }
}
