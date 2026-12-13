package com.qianxun.homestay.modules.notification.controller;

import com.qianxun.homestay.common.api.ApiResponse;
import com.qianxun.homestay.modules.notification.service.OrderVoiceNotificationService;
import com.qianxun.homestay.modules.notification.vo.OrderVoiceNotificationPageVO;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** 管理员新订单提醒查询接口。 */
@RestController
@RequestMapping("/api/admin/order-notifications")
public class AdminOrderNotificationController {
    private final OrderVoiceNotificationService service;
    public AdminOrderNotificationController(OrderVoiceNotificationService service) { this.service = service; }

    /** 按实例和游标查询新订单。 */
    @GetMapping
    public ApiResponse<OrderVoiceNotificationPageVO> list(
            @RequestParam(name = "instance_id", required = false) String instanceId,
            @RequestParam(required = false) String after) {
        return ApiResponse.success(service.findSince(instanceId, after));
    }
}
