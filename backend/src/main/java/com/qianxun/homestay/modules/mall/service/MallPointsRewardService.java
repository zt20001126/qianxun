package com.qianxun.homestay.modules.mall.service;

import com.qianxun.homestay.modules.mall.entity.MallOrderEntity;
import com.qianxun.homestay.modules.member.entity.MemberEntity;

/** 商城订单完成积分奖励。 */
public interface MallPointsRewardService {
    /** 在订单事务中向已加锁的会员发放本单奖励。 */
    void award(MemberEntity member, MallOrderEntity order);
}
