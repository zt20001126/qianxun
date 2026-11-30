import { DEFAULT_AVATAR_PATH } from '../config'

/** 兼容服务端旧默认头像路径，使用小程序包内的默认图片。 */
export function getMemberAvatar(avatar?: string | null): string {
  return avatar && !avatar.startsWith('/assets/') ? avatar : DEFAULT_AVATAR_PATH
}
