package com.qianxun.homestay.modules.payment.provider;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.catchThrowableOfType;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import com.wechat.pay.java.core.auth.Credential;
import com.wechat.pay.java.core.auth.Validator;
import com.wechat.pay.java.core.exception.ServiceException;
import com.wechat.pay.java.core.http.DefaultHttpClientBuilder;
import com.wechat.pay.java.core.http.HttpMethod;
import com.wechat.pay.java.core.http.HttpRequest;
import okhttp3.MediaType;
import okhttp3.OkHttpClient;
import okhttp3.Protocol;
import okhttp3.Response;
import okhttp3.ResponseBody;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;

/** 验证微信 SDK 在抛出预下单异常前记录约定的响应头。 */
@ExtendWith(OutputCaptureExtension.class)
class WechatPayGatewayTest {

    private static final String PREPAY_URL = "https://api.mch.weixin.qq.com/v3/pay/transactions/jsapi";
    private static final String PRIVATE_DETAIL = "test-private-detail";

    @Test
    void capturesRequestIdBeforeSdkThrowsForbidden(CapturedOutput output) {
        ServiceException exception = sendForbidden(PREPAY_URL, "wx-trace-123");

        assertThat(exception.getHttpStatusCode()).isEqualTo(403);
        assertThat(exception.getErrorCode()).isEqualTo("NO_AUTH");
        assertThat(exception.getErrorMessage()).isEqualTo(PRIVATE_DETAIL);
        assertThat(output).contains("微信预支付响应 status=403 request_id=wx-trace-123")
                .doesNotContain(PRIVATE_DETAIL, "test-authorization");
    }

    @Test
    void excludesInvalidIdsAndOtherEndpoints(CapturedOutput output) {
        sendForbidden(PREPAY_URL, "unexpected header content");
        sendForbidden(PREPAY_URL + "/another-operation", "not-a-prepay-request");

        assertThat(output).contains("微信预支付响应 status=403 request_id=unavailable")
                .doesNotContain("unexpected header content", "not-a-prepay-request");
    }

    private ServiceException sendForbidden(String url, String requestId) {
        Credential credential = mock(Credential.class);
        when(credential.getAuthorization(any(), any(), any())).thenReturn("test-authorization");
        Validator validator = mock(Validator.class);
        when(validator.getSerialNumber()).thenReturn("test-serial");
        // 用下一层拦截器模拟微信响应，执行 SDK 的真实错误处理且不发送外部请求。
        OkHttpClient httpClient = new OkHttpClient.Builder()
                .addInterceptor(WechatPayGateway::logPrepayRequestId)
                .addInterceptor(chain -> new Response.Builder()
                        .request(chain.request())
                        .protocol(Protocol.HTTP_1_1)
                        .code(403)
                        .message("Forbidden")
                        .header("request-id", requestId)
                        .body(ResponseBody.create(
                                "{\"code\":\"NO_AUTH\",\"message\":\"" + PRIVATE_DETAIL + "\"}",
                                MediaType.get("application/json")))
                        .build())
                .build();
        var sdk = new DefaultHttpClientBuilder()
                .credential(credential)
                .validator(validator)
                .okHttpClient(httpClient)
                .build();
        var request = new HttpRequest.Builder().url(url).httpMethod(HttpMethod.POST).build();
        return catchThrowableOfType(ServiceException.class, () -> sdk.execute(request, Object.class));
    }
}
