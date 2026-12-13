package com.qianxun.homestay.modules.mall.service.impl;

import com.qianxun.homestay.common.exception.BusinessException;
import com.qianxun.homestay.common.util.ApiTime;
import com.qianxun.homestay.modules.mall.dto.MallOrderQueryRequest;
import com.qianxun.homestay.modules.mall.dto.MallShipRequest;
import com.qianxun.homestay.modules.mall.entity.MallOrderEntity;
import com.qianxun.homestay.modules.mall.enums.MallOrderStatus;
import com.qianxun.homestay.modules.mall.mapper.MallOrderMapper;
import com.qianxun.homestay.modules.mall.service.MallOrderService;
import com.qianxun.homestay.modules.mall.vo.AppMallOrderDetailVO;
import com.qianxun.homestay.modules.mall.vo.MallOrderPageVO;
import com.qianxun.homestay.modules.mall.vo.MallOrderVO;
import com.qianxun.homestay.modules.member.entity.MemberEntity;
import com.qianxun.homestay.modules.member.mapper.MemberMapper;
import com.qianxun.homestay.modules.mall.service.MallPointsRewardService;
import com.qianxun.homestay.modules.mall.mapper.MallRefundMapper;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** 提供商城订单查询、履约状态维护及完成订单的积分奖励。 */
@Service
public class MallOrderServiceImpl implements MallOrderService {
    private final MallOrderMapper orderMapper;
    private final MemberMapper memberMapper;
    private final MallPointsRewardService rewards;
    private final MallRefundMapper refunds;

    public MallOrderServiceImpl(MallOrderMapper orderMapper, MemberMapper memberMapper,
            MallPointsRewardService rewards, MallRefundMapper refunds) {
        this.orderMapper = orderMapper;
        this.memberMapper = memberMapper;
        this.rewards = rewards;
        this.refunds = refunds;
    }
    @Override
    @Transactional(readOnly = true)
    public MallOrderPageVO findPage(MallOrderQueryRequest request) {
        MallOrderQueryRequest normalizedRequest = normalizeQuery(request);
        long offset = (long) (normalizedRequest.page() - 1) * normalizedRequest.size();
        return new MallOrderPageVO(
                orderMapper.findPage(normalizedRequest, offset).stream().map(this::toVO).toList(),
                orderMapper.count(normalizedRequest), normalizedRequest.page(), normalizedRequest.size());
    }
    @Override public MallOrderPageVO findMemberPage(Long memberId, int page, int size) {
        return new MallOrderPageVO(orderMapper.findMemberPage(memberId, (long) (page - 1) * size, size)
                .stream().map(this::toVO).toList(), orderMapper.countMember(memberId), page, size);
    }
    @Override @Transactional(readOnly = true)
    public AppMallOrderDetailVO findMemberById(Long memberId, Long id) {
        // 会员详情查询必须在 SQL 层同时限制归属，未命中统一按不存在返回。
        MallOrderEntity order = orderMapper.findMemberById(memberId, id);
        if (order == null) throw new BusinessException(HttpStatus.NOT_FOUND, "商城订单不存在");
        return toAppDetailVO(order);
    }
    @Override public MallOrderVO findById(Long id) { MallOrderEntity order = requireOrder(id, false);
        var refund = refunds.findLatest(id);
        return toVO(order, refund == null ? null : refund.getStatus());
    }

    @Override @Transactional public MallOrderVO ship(Long id, MallShipRequest request) {
        MallOrderEntity order = requireOrder(id, true);
        if (!MallOrderStatus.PENDING_SHIPMENT.name().equals(order.getStatus())) {
            throw new BusinessException(HttpStatus.CONFLICT, "当前订单不支持发货");
        }
        // 退款结果尚未确定时阻止发货，避免资金已退回但商品同时发出。
        if (orderMapper.hasPendingRefund(id)) {
            throw new BusinessException(HttpStatus.CONFLICT, "订单退款处理中，暂不能发货");
        }
        if (orderMapper.markShipped(id, request.expressCompany().trim(), request.trackingNo().trim()) != 1) {
            throw new BusinessException(HttpStatus.CONFLICT, "订单状态已变化");
        }
        return toVO(requireOrder(id, false));
    }

    @Override @Transactional public MallOrderVO complete(Long id) {
        MallOrderEntity order = requireOrder(id, true);
        if (MallOrderStatus.COMPLETED.name().equals(order.getStatus())) return toVO(order);
        if (!MallOrderStatus.SHIPPED.name().equals(order.getStatus())) {
            throw new BusinessException(HttpStatus.CONFLICT, "仅已发货订单可完成");
        }
        MemberEntity member = memberMapper.findByIdForUpdate(order.getMemberId());
        if (member == null) throw new BusinessException(HttpStatus.INTERNAL_SERVER_ERROR, "订单会员不存在");
        if (orderMapper.markCompleted(id) != 1) throw new BusinessException(HttpStatus.CONFLICT, "订单状态已变化");
        rewards.award(member, order);
        return toVO(requireOrder(id, false));
    }

    private MallOrderEntity requireOrder(Long id, boolean lock) {
        MallOrderEntity order = lock ? orderMapper.findByIdForUpdate(id) : orderMapper.findById(id);
        if (order == null) throw new BusinessException(HttpStatus.NOT_FOUND, "商城订单不存在");
        return order;
    }

    /** 去除空白关键词，避免空白字符意外缩小管理员的查询范围。 */
    private MallOrderQueryRequest normalizeQuery(MallOrderQueryRequest request) {
        String keyword = request.keyword() == null ? null : request.keyword().trim();
        if (keyword != null && keyword.isEmpty()) {
            keyword = null;
        }
        return new MallOrderQueryRequest(request.status(), keyword, request.page(), request.size());
    }

    private MallOrderVO toVO(MallOrderEntity order) { return toVO(order, null); }

    private MallOrderVO toVO(MallOrderEntity order, String refundStatus) {
        return new MallOrderVO(order.getFulfillmentType(), refundStatus, order.getId(), order.getOrderNo(), order.getMemberId(), order.getProductName(), order.getProductImage(),
                order.getQuantity(), order.getTotalAmount().setScale(2).toPlainString(),
                order.getPaidAmount().setScale(2).toPlainString(), order.getPointsUsed(), order.getRecipientName(),
                order.getRecipientPhone(), order.getShippingAddress(), order.getStatus(), order.getExpressCompany(),
                order.getTrackingNo(), ApiTime.fromShanghai(order.getPaidAt()), ApiTime.fromShanghai(order.getShippedAt()),
                ApiTime.fromShanghai(order.getCompletedAt()), ApiTime.fromShanghai(order.getCreatedAt()));
    }

    private AppMallOrderDetailVO toAppDetailVO(MallOrderEntity order) {
        return new AppMallOrderDetailVO(order.getFulfillmentType(), order.getId(), order.getOrderNo(), order.getProductName(), order.getProductImage(), order.getQuantity(),
                order.getTotalAmount().setScale(2).toPlainString(), order.getPaidAmount().setScale(2).toPlainString(),
                order.getPointsUsed(), order.getRecipientName(), order.getRecipientPhone(), order.getShippingAddress(),
                order.getStatus(), order.getExpressCompany(), order.getTrackingNo(), ApiTime.fromShanghai(order.getPaidAt()),
                ApiTime.fromShanghai(order.getShippedAt()), ApiTime.fromShanghai(order.getCompletedAt()),
                ApiTime.fromShanghai(order.getCreatedAt()));
    }
}
