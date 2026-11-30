package com.qianxun.homestay.modules.payment.controller;

import com.qianxun.homestay.common.api.ApiResponse;
import com.qianxun.homestay.common.security.AuthPrincipal;
import com.qianxun.homestay.modules.payment.service.MockPaymentService;
import com.qianxun.homestay.modules.payment.service.PaymentTimeoutService;
import com.qianxun.homestay.modules.payment.vo.MockPayVO;
import com.qianxun.homestay.modules.payment.vo.PaymentStatusVO;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** 小程序住宿支付查询、模拟支付及待支付交易关闭接口。 */
@RestController
@RequestMapping("/api/app/payments")
public class AppPaymentController {

    private final MockPaymentService mockPaymentService;
    private final PaymentTimeoutService paymentTimeoutService;

    public AppPaymentController(MockPaymentService mockPaymentService, PaymentTimeoutService paymentTimeoutService) {
        this.mockPaymentService = mockPaymentService;
        this.paymentTimeoutService = paymentTimeoutService;
    }

    /** 查询当前会员支付交易状态。 */
    @GetMapping("/{paymentNo}")
    public ApiResponse<PaymentStatusVO> status(
            @AuthenticationPrincipal AuthPrincipal principal,
            @PathVariable String paymentNo) {
        return ApiResponse.success(mockPaymentService.findStatus(principal.id(), paymentNo));
    }

    /** 明确点击支付后，由服务端以预支付快照金额模拟成功。 */
    @PostMapping("/{paymentNo}/mock-pay")
    public ApiResponse<MockPayVO> mockPay(
            @AuthenticationPrincipal AuthPrincipal principal,
            @PathVariable String paymentNo) {
        return ApiResponse.success(mockPaymentService.mockPay(principal.id(), paymentNo));
    }

    /** 离开支付页时关闭当前会员的未支付住宿交易。 */
    @PostMapping("/{paymentNo}/close")
    public ApiResponse<Void> close(
            @AuthenticationPrincipal AuthPrincipal principal,
            @PathVariable String paymentNo) {
        paymentTimeoutService.closeMyPayment(principal.id(), paymentNo);
        return ApiResponse.success(null);
    }
}
