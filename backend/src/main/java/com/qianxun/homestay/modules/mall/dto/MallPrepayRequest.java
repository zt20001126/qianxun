package com.qianxun.homestay.modules.mall.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.PositiveOrZero;

/** 商城预支付时的商品和收货资料。 */
public record MallPrepayRequest(
        /** 商品编号。 */ @NotNull @Positive Long productId,
        /** 购买数量。 */ @NotNull @Positive @Max(100000) Integer quantity,
        /** 申请使用的积分数量。 */ @PositiveOrZero Integer pointsUsed,
        /** 收货人姓名。 */ String recipientName,
        /** 收货手机号。 */ String recipientPhone,
        /** 收货地址。 */ String shippingAddress) {
}
