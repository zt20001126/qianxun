package com.qianxun.homestay.modules.member.service;

/** 管理会员头像的对象存储引用及读取地址。 */
public interface MemberAvatarService {

    /** 校验并保存头像，返回持久化使用的 COS 引用。 */
    String upload(Long memberId, String avatarBase64);

    /** 将 COS 引用转换成临时读取地址，并兼容原有默认头像。 */
    String readUrl(String avatar);
}
