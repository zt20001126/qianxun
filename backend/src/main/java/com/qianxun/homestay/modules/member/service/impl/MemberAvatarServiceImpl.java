package com.qianxun.homestay.modules.member.service.impl;

import static com.qianxun.homestay.modules.member.dto.MemberProfileUpdateDTO.MAX_AVATAR_BYTES;

import com.qianxun.homestay.common.exception.BusinessException;
import com.qianxun.homestay.modules.member.service.MemberAvatarService;
import com.qianxun.homestay.modules.storage.service.CosStorageService;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Duration;
import java.util.Base64;
import java.util.HexFormat;
import java.util.Locale;
import javax.imageio.ImageIO;
import javax.imageio.stream.MemoryCacheImageInputStream;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

/** 为会员头像校验图片、去除元数据并签发读取地址。 */
@Service
public class MemberAvatarServiceImpl implements MemberAvatarService {
    private static final String COS_REFERENCE_PREFIX = "cos://";
    private static final String AVATAR_DIRECTORY = "members/avatars/";
    private static final Duration URL_LIFETIME = Duration.ofHours(1);
    private static final int MAX_IMAGE_SIDE = 2048;

    private final CosStorageService storage;
    private final String defaultAvatar;

    public MemberAvatarServiceImpl(
            CosStorageService storage, @Value("${app.auth.default-avatar}") String defaultAvatar) {
        this.storage = storage;
        this.defaultAvatar = defaultAvatar;
    }

    @Override
    public String upload(Long memberId, String avatarBase64) {
        byte[] imageBytes;
        try {
            imageBytes = Base64.getDecoder().decode(avatarBase64);
        } catch (IllegalArgumentException exception) {
            throw invalidImage();
        }
        if (imageBytes.length > MAX_AVATAR_BYTES) {
            throw new BusinessException(HttpStatus.BAD_REQUEST, "头像图片不能超过 512 KB");
        }
        AvatarImage image = readImage(imageBytes);
        // 同一会员重试同一张图时复用对象键，避免重复写出新对象。
        String key = AVATAR_DIRECTORY + memberId + "/" + contentHash(imageBytes) + "." + image.format();
        storage.upload(key, new ByteArrayInputStream(image.bytes()), image.bytes().length, "image/" + image.format());
        return COS_REFERENCE_PREFIX + key;
    }

    @Override
    public String readUrl(String avatar) {
        if (avatar == null || avatar.isBlank()) {
            return defaultAvatar;
        }
        if (avatar.startsWith(COS_REFERENCE_PREFIX + AVATAR_DIRECTORY)) {
            return storage.signedReadUrl(avatar.substring(COS_REFERENCE_PREFIX.length()), URL_LIFETIME);
        }
        return avatar;
    }

    private AvatarImage readImage(byte[] bytes) {
        // 解码前检查尺寸，重新编码时丢弃原图中的定位等元数据。
        try (var input = new MemoryCacheImageInputStream(new ByteArrayInputStream(bytes))) {
            var readers = ImageIO.getImageReaders(input);
            if (!readers.hasNext()) {
                throw invalidImage();
            }
            var reader = readers.next();
            try {
                reader.setInput(input, true, true);
                String format = reader.getFormatName().toLowerCase(Locale.ROOT);
                if (!"jpeg".equals(format) && !"png".equals(format)) {
                    throw invalidImage();
                }
                if (reader.getWidth(0) > MAX_IMAGE_SIDE || reader.getHeight(0) > MAX_IMAGE_SIDE) {
                    throw new BusinessException(HttpStatus.BAD_REQUEST, "头像图片长宽不能超过 2048 像素");
                }
                var output = new ByteArrayOutputStream();
                if (!ImageIO.write(reader.read(0), format, output)) {
                    throw invalidImage();
                }
                return new AvatarImage(format, output.toByteArray());
            } finally {
                reader.dispose();
            }
        } catch (IOException exception) {
            throw invalidImage();
        }
    }

    private String contentHash(byte[] bytes) {
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(bytes));
        } catch (NoSuchAlgorithmException exception) {
            throw new IllegalStateException("无法计算头像内容摘要", exception);
        }
    }

    private BusinessException invalidImage() {
        return new BusinessException(HttpStatus.BAD_REQUEST, "请选择有效的 JPG 或 PNG 头像图片");
    }

    /** 解码校验后重新编码的头像。 */
    private record AvatarImage(String format, byte[] bytes) { }
}
