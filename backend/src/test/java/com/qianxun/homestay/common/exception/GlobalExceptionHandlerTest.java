package com.qianxun.homestay.common.exception;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import com.wechat.pay.java.core.exception.ServiceException;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
import org.springframework.http.HttpStatus;

/** 验证未预期异常的诊断日志不泄露异常内容。 */
@ExtendWith(OutputCaptureExtension.class)
class GlobalExceptionHandlerTest {

    @Test
    void unexpectedExceptionRecordsTypeWithoutSensitiveMessage(CapturedOutput output) {
        var response = new GlobalExceptionHandler().handleUnexpectedException(
                new IllegalStateException("sensitive-credential"));

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.INTERNAL_SERVER_ERROR);
        assertThat(output).contains("exception=IllegalStateException");
        assertThat(output).doesNotContain("sensitive-credential");
    }

    @Test
    void wechatErrorRecordsOnlyStatusAndSafeErrorCode(CapturedOutput output) {
        ServiceException exception = mock(ServiceException.class);
        when(exception.getHttpStatusCode()).thenReturn(403);
        when(exception.getErrorCode()).thenReturn("NO_AUTH");
        when(exception.getMessage()).thenReturn("sensitive-credential");

        new GlobalExceptionHandler().handleUnexpectedException(exception);

        assertThat(output).contains("status=403 code=NO_AUTH");
        assertThat(output).doesNotContain("sensitive-credential");
    }
}
