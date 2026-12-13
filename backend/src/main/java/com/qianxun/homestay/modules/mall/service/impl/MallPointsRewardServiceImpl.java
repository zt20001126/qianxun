package com.qianxun.homestay.modules.mall.service.impl;

import com.qianxun.homestay.common.exception.BusinessException;
import com.qianxun.homestay.modules.mall.entity.MallOrderEntity;
import com.qianxun.homestay.modules.mall.service.MallPointsRewardService;
import com.qianxun.homestay.modules.member.entity.MemberEntity;
import com.qianxun.homestay.modules.member.mapper.MemberMapper;
import com.qianxun.homestay.modules.points.entity.PointsLogEntity;
import com.qianxun.homestay.modules.points.enums.PointsLogType;
import com.qianxun.homestay.modules.points.mapper.PointsLogMapper;
import java.math.RoundingMode;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

/** 线上确认完成与线下支付完成共用的积分入账逻辑。 */
@Service
public class MallPointsRewardServiceImpl implements MallPointsRewardService {
    private final MemberMapper memberMapper;
    private final PointsLogMapper pointsLogMapper;

    public MallPointsRewardServiceImpl(MemberMapper memberMapper, PointsLogMapper pointsLogMapper) {
        this.memberMapper = memberMapper;
        this.pointsLogMapper = pointsLogMapper;
    }

    @Override
    @Transactional(propagation = Propagation.MANDATORY)
    public void award(MemberEntity member, MallOrderEntity order) {
        int reward;
        int balance;
        int growth;
        try {
            reward = order.getPaidAmount().setScale(0, RoundingMode.DOWN).intValueExact();
            balance = Math.addExact(member.getPoints(), reward);
            growth = Math.addExact(member.getGrowthPoints(), reward);
        } catch (ArithmeticException exception) {
            throw new BusinessException(HttpStatus.UNPROCESSABLE_ENTITY, "积分超出可记录范围");
        }
        Long id = order.getId();
        String refNo = "ORDER_REWARD:MALL:" + id;
        if (pointsLogMapper.existsByRefNo(refNo)) {
            throw new BusinessException(HttpStatus.CONFLICT, "订单奖励流水与订单状态不一致");
        }
        if (memberMapper.updateRewardBalances(member.getId(), balance, growth) != 1) {
            throw new BusinessException(HttpStatus.CONFLICT, "积分余额更新失败");
        }
        PointsLogEntity log = new PointsLogEntity();
        log.setMemberId(member.getId());
        log.setMallOrderId(id);
        log.setType(PointsLogType.ORDER_REWARD);
        log.setPoints(reward);
        log.setGrowthPoints(reward);
        log.setBalanceAfter(balance);
        log.setAmount(order.getPaidAmount());
        log.setRefNo(refNo);
        log.setRemark("商城订单完成奖励");
        if (pointsLogMapper.insert(log) != 1) throw new BusinessException(HttpStatus.INTERNAL_SERVER_ERROR, "积分流水写入失败");
    }
}
