package com.qianxun.homestay.modules.notification.service.impl;

import com.qianxun.homestay.common.exception.BusinessException;
import com.qianxun.homestay.modules.mall.entity.MallOrderEntity;
import com.qianxun.homestay.modules.mall.mapper.MallOrderMapper;
import com.qianxun.homestay.modules.notification.event.OrderNotificationEvent;
import com.qianxun.homestay.modules.notification.service.OrderVoiceNotificationService;
import com.qianxun.homestay.modules.notification.vo.OrderVoiceNotificationPageVO;
import com.qianxun.homestay.modules.notification.vo.OrderVoiceNotificationVO;
import java.time.ZoneId;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Deque;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

/** 使用有界进程内缓存保存已提交订单事件，适用于单实例部署。 */
@Service
public class OrderVoiceNotificationServiceImpl implements OrderVoiceNotificationService {
    private static final int CAPACITY = 1000;
    private static final int PAGE_SIZE = 100;
    private static final ZoneId BUSINESS_ZONE = ZoneId.of("Asia/Shanghai");
    private final String instanceId = UUID.randomUUID().toString();
    private final Deque<OrderVoiceNotificationVO> events = new ArrayDeque<>();
    private final Set<String> keys = new HashSet<>();
    private final MallOrderMapper mallOrders;
    private long sequence;

    public OrderVoiceNotificationServiceImpl(MallOrderMapper mallOrders) {
        this.mallOrders = mallOrders;
    }

    @Override
    public void record(OrderNotificationEvent event) {
        String type;
        if (event.type() == OrderNotificationEvent.Type.STAY_PAID) {
            type = "STAY";
        } else if (event.type() == OrderNotificationEvent.Type.MALL_PAID) {
            MallOrderEntity order = mallOrders.findById(event.orderId());
            if (order == null || order.getFulfillmentType() == null) {
                throw new IllegalStateException("商城订单不存在或缺少履约类型");
            }
            type = "MALL_" + order.getFulfillmentType().name();
        } else {
            return;
        }
        synchronized (this) {
            String key = type + ":" + event.orderId();
            if (!keys.add(key)) return;
            events.addLast(new OrderVoiceNotificationVO(Long.toString(++sequence), type,
                    event.orderId().toString(), event.occurredAt().atZone(BUSINESS_ZONE).toOffsetDateTime()));
            if (events.size() > CAPACITY) {
                OrderVoiceNotificationVO removed = events.removeFirst();
                keys.remove(removed.type() + ":" + removed.orderId());
            }
        }
    }

    @Override
    public synchronized OrderVoiceNotificationPageVO findSince(String requestedInstance, String after) {
        if ((requestedInstance == null) != (after == null)) {
            throw new BusinessException(HttpStatus.BAD_REQUEST, "游标参数不完整");
        }
        if (after == null) return page(sequence, List.of(), false, false);
        long cursor;
        try {
            if (!after.matches("0|[1-9][0-9]{0,18}")) throw new NumberFormatException();
            cursor = Long.parseLong(after);
        } catch (NumberFormatException ex) {
            throw new BusinessException(HttpStatus.BAD_REQUEST, "游标参数不正确");
        }
        if (!instanceId.equals(requestedInstance) || cursor > sequence
                || (!events.isEmpty() && cursor < Long.parseLong(events.peekFirst().sequence()) - 1)) {
            return page(sequence, List.of(), false, true);
        }
        List<OrderVoiceNotificationVO> found = new ArrayList<>();
        for (OrderVoiceNotificationVO event : events) {
            if (Long.parseLong(event.sequence()) > cursor && found.size() < PAGE_SIZE) found.add(event);
        }
        long next = found.isEmpty() ? cursor : Long.parseLong(found.getLast().sequence());
        return page(next, found, next < sequence, false);
    }

    private OrderVoiceNotificationPageVO page(long next, List<OrderVoiceNotificationVO> found,
                                              boolean hasMore, boolean gap) {
        return new OrderVoiceNotificationPageVO(instanceId, Long.toString(next), found, hasMore, gap);
    }
}
