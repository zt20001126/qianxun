package com.qianxun.homestay.modules.mall.service.impl;

import com.qianxun.homestay.common.exception.BusinessException;
import com.qianxun.homestay.modules.mall.enums.MallFulfillmentType;
import com.qianxun.homestay.modules.mall.entity.MallOrderEntity;
import com.qianxun.homestay.modules.mall.service.MallPointsRefundService;
import com.qianxun.homestay.modules.member.entity.MemberEntity;
import com.qianxun.homestay.modules.member.mapper.MemberMapper;
import com.qianxun.homestay.modules.points.entity.PointsLogEntity;
import com.qianxun.homestay.modules.points.enums.PointsLogType;
import com.qianxun.homestay.modules.points.mapper.PointsLogMapper;
import com.qianxun.homestay.modules.points.service.PointsBalanceService;
import java.time.LocalDateTime;
import java.time.ZoneId;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

/** 按原抵扣流水返还商城积分，复用调用方事务。 */
@Service
public class MallPointsRefundServiceImpl implements MallPointsRefundService {
    private static final ZoneId BUSINESS_ZONE = ZoneId.of("Asia/Shanghai");
    private final MemberMapper members;
    private final PointsLogMapper logs;
    private final PointsBalanceService balances;

    public MallPointsRefundServiceImpl(MemberMapper members, PointsLogMapper logs, PointsBalanceService balances) {
        this.members = members;
        this.logs = logs;
        this.balances = balances;
    }
    @Override @Transactional(propagation = Propagation.MANDATORY)
    public void returnPoints(MemberEntity member, MallOrderEntity order) {
        if (order.getFulfillmentType() == MallFulfillmentType.OFFLINE) reverseReward(member, order);
        if (order.getPointsUsed() == 0) return;
        PointsLogEntity redeemed = logs.findByRefNo("REDEEM:MALL:" + order.getId());
        if (redeemed == null || !member.getId().equals(redeemed.getMemberId())
                || !order.getId().equals(redeemed.getMallOrderId()) || redeemed.getPoints() != -order.getPointsUsed()) {
            throw new BusinessException(HttpStatus.INTERNAL_SERVER_ERROR, "订单抵扣积分流水不一致");
        }
        int balance;
        try { balance = Math.addExact(member.getPoints(), order.getPointsUsed()); }
        catch (ArithmeticException exception) { throw new BusinessException(HttpStatus.CONFLICT, "积分余额超出范围"); }
        if (members.updatePointsBalance(member.getId(), balance) != 1) throw new BusinessException(HttpStatus.INTERNAL_SERVER_ERROR, "积分返还失败");
        PointsLogEntity returned = new PointsLogEntity();
        returned.setMemberId(member.getId()); returned.setMallOrderId(order.getId()); returned.setType(PointsLogType.RETURN);
        returned.setPoints(order.getPointsUsed()); returned.setGrowthPoints(0); returned.setBalanceAfter(balance);
        returned.setDiscountAmount(redeemed.getDiscountAmount()); returned.setRefNo("RETURN:MALL:" + order.getId());
        returned.setRemark("商城退款返还抵扣积分");
        if (logs.insert(returned) != 1) throw new BusinessException(HttpStatus.INTERNAL_SERVER_ERROR, "退款积分流水写入失败");
    }

    /** 冲回本单奖励，可用积分扣至零后仍按原数返还抵扣积分。 */
    private void reverseReward(MemberEntity member, MallOrderEntity order) {
        PointsLogEntity reward = logs.findByRefNo("ORDER_REWARD:MALL:" + order.getId());
        if (reward == null) throw new BusinessException(HttpStatus.INTERNAL_SERVER_ERROR, "订单奖励积分流水不存在");
        // 其他待支付交易已占用的积分不能在退款时扣回。
        int available = balances.availableForLockedMember(member, LocalDateTime.now(BUSINESS_ZONE));
        int pointsToReverse = Math.min(available, reward.getPoints());
        int balance = member.getPoints() - pointsToReverse;
        int growth = member.getGrowthPoints() - reward.getGrowthPoints();
        if (members.updateRewardBalances(member.getId(), balance, growth) != 1) {
            throw new BusinessException(HttpStatus.INTERNAL_SERVER_ERROR, "订单奖励积分冲回失败");
        }
        PointsLogEntity reversal = new PointsLogEntity();
        reversal.setMemberId(member.getId());
        reversal.setMallOrderId(order.getId());
        reversal.setType(PointsLogType.ADJUST);
        reversal.setPoints(-pointsToReverse);
        reversal.setGrowthPoints(-reward.getGrowthPoints());
        reversal.setBalanceAfter(balance);
        reversal.setRefNo("REVERSE_REWARD:MALL:" + order.getId());
        reversal.setRemark("线下商城退款冲回奖励积分");
        if (logs.insert(reversal) != 1) throw new BusinessException(HttpStatus.INTERNAL_SERVER_ERROR, "奖励冲回流水写入失败");
        member.setPoints(balance);
    }
}
