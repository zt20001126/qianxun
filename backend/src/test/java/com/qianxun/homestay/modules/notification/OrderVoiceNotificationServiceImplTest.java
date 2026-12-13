package com.qianxun.homestay.modules.notification;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

import com.qianxun.homestay.common.exception.BusinessException;
import com.qianxun.homestay.modules.mall.entity.MallOrderEntity;
import com.qianxun.homestay.modules.mall.enums.MallFulfillmentType;
import com.qianxun.homestay.modules.mall.mapper.MallOrderMapper;
import com.qianxun.homestay.modules.notification.event.OrderNotificationEvent;
import com.qianxun.homestay.modules.notification.event.OrderNotificationEvent.Type;
import com.qianxun.homestay.modules.notification.service.impl.OrderVoiceNotificationServiceImpl;
import java.time.LocalDateTime;
import org.junit.jupiter.api.Test;

/** 新订单提醒的类型、去重和游标边界。 */
class OrderVoiceNotificationServiceImplTest {
    private final MallOrderMapper mapper = mock(MallOrderMapper.class);
    private final OrderVoiceNotificationServiceImpl service = new OrderVoiceNotificationServiceImpl(mapper);

    private OrderNotificationEvent event(Type type, long id) {
        return new OrderNotificationEvent(type, id, null, null, LocalDateTime.of(2026, 12, 13, 12, 0));
    }

    @Test
    void returnsOnlyNewPaidOrdersAndDeduplicates() {
        service.record(event(Type.STAY_PAID, 1));
        var initial = service.findSince(null, null);
        MallOrderEntity online = new MallOrderEntity();
        online.setFulfillmentType(MallFulfillmentType.ONLINE);
        MallOrderEntity offline = new MallOrderEntity();
        offline.setFulfillmentType(MallFulfillmentType.OFFLINE);
        when(mapper.findById(2L)).thenReturn(online);
        when(mapper.findById(3L)).thenReturn(offline);
        service.record(event(Type.STAY_PAID, 4));
        service.record(event(Type.STAY_PAID, 4));
        service.record(event(Type.MALL_PAID, 2));
        service.record(event(Type.MALL_PAID, 3));
        service.record(event(Type.STAY_CANCELLED, 5));
        var result = service.findSince(initial.instanceId(), initial.nextAfter());
        assertEquals(java.util.List.of("STAY", "MALL_ONLINE", "MALL_OFFLINE"),
                result.events().stream().map(item -> item.type()).toList());
        assertFalse(result.hasMore());
        assertTrue(service.findSince(initial.instanceId(), result.nextAfter()).events().isEmpty());
    }

    @Test
    void detectsInvalidOrExpiredCursorAndPagesResults() {
        var initial = service.findSince(null, null);
        assertThrows(BusinessException.class, () -> service.findSince(initial.instanceId(), "-1"));
        assertThrows(BusinessException.class, () -> service.findSince(null, "0"));
        for (long id = 1; id <= 1001; id++) service.record(event(Type.STAY_PAID, id));
        assertTrue(service.findSince(initial.instanceId(), "0").gap());
        assertTrue(service.findSince("another-instance", "1").gap());
        var first = service.findSince(initial.instanceId(), "1");
        assertEquals(100, first.events().size());
        assertTrue(first.hasMore());
        assertEquals("102", service.findSince(initial.instanceId(), first.nextAfter()).events().getFirst().sequence());
    }
}
