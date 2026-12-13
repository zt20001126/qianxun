package com.qianxun.homestay.modules.mall;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import com.qianxun.homestay.modules.mall.dto.MallPrepayRequest;
import com.qianxun.homestay.modules.mall.entity.MallProductEntity;
import com.qianxun.homestay.modules.mall.mapper.MallOrderMapper;
import com.qianxun.homestay.modules.mall.mapper.MallPaymentMapper;
import com.qianxun.homestay.modules.mall.mapper.MallProductMapper;
import com.qianxun.homestay.modules.mall.service.impl.MallPaymentServiceImpl;
import com.qianxun.homestay.modules.member.entity.MemberEntity;
import com.qianxun.homestay.modules.member.mapper.MemberMapper;
import com.qianxun.homestay.modules.order.domain.OrderNoGenerator;
import com.qianxun.homestay.modules.payment.config.WechatPayProperties;
import com.qianxun.homestay.modules.points.domain.PointsRedemptionQuote;
import com.qianxun.homestay.modules.points.mapper.PointsLogMapper;
import com.qianxun.homestay.modules.points.service.PointsBalanceService;
import java.math.BigDecimal;
import java.time.Duration;
import java.time.Instant;
import org.junit.jupiter.api.Test;
import org.springframework.context.ApplicationEventPublisher;

/** 验证商城新建支付交易的有效期。 */
class MallPaymentExpiryTest {
    @Test
    void newPaymentExpiresFiveMinutesAfterCreation() {
        MallProductMapper products = mock(MallProductMapper.class);
        MallPaymentMapper payments = mock(MallPaymentMapper.class);
        MemberMapper members = mock(MemberMapper.class);
        PointsBalanceService points = mock(PointsBalanceService.class);
        MallProductEntity product = new MallProductEntity();
        product.setId(1L);
        product.setName("测试商品");
        product.setStatus("ON_SHELF");
        product.setFulfillmentType(com.qianxun.homestay.modules.mall.enums.MallFulfillmentType.ONLINE);
        product.setPrice(new BigDecimal("1.00"));
        MemberEntity member = new MemberEntity();
        when(products.findById(1L)).thenReturn(product);
        when(members.findByIdForUpdate(2L)).thenReturn(member);
        when(points.calculateForLockedMember(eq(member), any(), eq(0), any())).thenReturn(
                new PointsRedemptionQuote(new BigDecimal("1.00"), 0, 30, 0, 0,
                        BigDecimal.ZERO, new BigDecimal("1.00")));
        when(payments.insert(any())).thenReturn(1);
        MallPaymentServiceImpl service = new MallPaymentServiceImpl(products, payments, mock(MallOrderMapper.class),
                members, points, mock(PointsLogMapper.class), new WechatPayProperties(),
                mock(OrderNoGenerator.class), mock(ApplicationEventPublisher.class), mock(com.qianxun.homestay.modules.mall.service.MallPointsRewardService.class));
        Instant before = Instant.now();
        var payment = service.prepay(2L, new MallPrepayRequest(1L, 1, 0, "收货人", "13800000000", "地址"));
        Instant after = Instant.now();
        assertThat(payment.expiresAt().toInstant()).isBetween(before.plus(Duration.ofMinutes(5)),
                after.plus(Duration.ofMinutes(5)));
    }
}
