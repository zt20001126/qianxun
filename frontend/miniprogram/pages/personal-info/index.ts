/** 读取和保存当前会员的头像与昵称。 */
import { DEFAULT_AVATAR_PATH } from '../../config'
import { getMyMember, updateMyMemberProfile } from '../../services/member'
import { getMemberAvatar } from '../../utils/member-avatar'
import { fadeNativeNavigation } from '../../utils/navigation-fade'
import { getSavedMember, getValidToken, saveCurrentMember } from '../../utils/session'

const AVATAR_WIDTH = 640
const AVATAR_QUALITY = 80
const MAX_AVATAR_BYTES = 512 * 1024

/** 缩小相册原图，再将临时文件编码后随资料一起保存。 */
async function readChosenAvatar(path: string, size: number): Promise<string> {
  const compressed = await new Promise<string>((resolve) => {
    wx.compressImage({
      src: path,
      compressedWidth: AVATAR_WIDTH,
      quality: AVATAR_QUALITY,
      success: (result) => resolve(result.tempFilePath),
      fail: () => resolve(size <= MAX_AVATAR_BYTES ? path : ''),
    })
  })
  if (!compressed) throw new Error('图片过大，请选择其他头像')
  return new Promise<string>((resolve, reject) => {
    wx.getFileSystemManager().readFile({
      filePath: compressed,
      encoding: 'base64',
      success: ({ data }) => {
        if (typeof data !== 'string') {
          reject(new Error('无法读取图片，请重新选择'))
          return
        }
        const padding = data.endsWith('==') ? 2 : Number(data.endsWith('='))
        if (data.length * 3 / 4 - padding > MAX_AVATAR_BYTES) {
          reject(new Error('图片过大，请选择其他头像'))
          return
        }
        resolve(data)
      },
      fail: () => reject(new Error('无法读取图片，请重新选择')),
    })
  })
}

Page({
  onPageScroll: fadeNativeNavigation,

  data: {
    nickname: '',
    originalNickname: '',
    avatar: DEFAULT_AVATAR_PATH,
    avatarDraft: '',
    loading: true,
    loadFailed: false,
    choosing: false,
    saving: false,
  },

  onLoad() {
    void this.loadProfile()
  },

  async loadProfile() {
    this.setData({ loading: true, loadFailed: false })
    try {
      const member = await getMyMember()
      this.setData({
        nickname: member.nickname,
        originalNickname: member.nickname,
        avatar: getMemberAvatar(member.avatar),
      })
    } catch {
      this.setData({ loadFailed: true })
    } finally {
      this.setData({ loading: false })
    }
  },

  onNicknameInput(event: WechatMiniprogram.Input) {
    this.setData({ nickname: event.detail.value })
  },

  onAvatarError() {
    if (this.data.avatarDraft) {
      this.setData({ avatarDraft: '' })
      wx.showToast({ title: '无法预览图片，请重新选择', icon: 'none' })
    } else if (this.data.avatar !== DEFAULT_AVATAR_PATH) {
      this.setData({ avatar: DEFAULT_AVATAR_PATH })
    }
  },

  onChooseAvatar() {
    if (this.data.choosing || this.data.saving) return
    this.setData({ choosing: true })
    wx.chooseMedia({
      count: 1,
      mediaType: ['image'],
      sourceType: ['album'],
      success: ({ tempFiles }) => {
        const file = tempFiles[0]
        this.setData({ avatarDraft: file?.tempFilePath || '' })
        this.avatarDraftSize = file?.size || 0
      },
      fail: (error) => {
        if (!error.errMsg.includes('cancel')) {
          wx.showToast({ title: '无法打开相册，请重试', icon: 'none' })
        }
      },
      complete: () => this.setData({ choosing: false }),
    })
  },

  avatarDraftSize: 0,

  async onSave() {
    if (this.data.loading || this.data.loadFailed || this.data.choosing || this.data.saving) return
    const nickname = this.data.nickname.trim()
    if (!nickname) {
      wx.showToast({ title: '请输入昵称', icon: 'none' })
      return
    }
    const token = getValidToken()
    this.setData({ saving: true })
    try {
      const avatarBase64 = this.data.avatarDraft
        ? await readChosenAvatar(this.data.avatarDraft, this.avatarDraftSize)
        : undefined
      if (getValidToken() !== token) return
      const member = await updateMyMemberProfile(nickname, avatarBase64)
      if (getValidToken() !== token) return
      const cached = getSavedMember()
      // 保留登录会话中的完整手机号，资料接口只返回脱敏号码。
      if (cached?.id === member.id) {
        saveCurrentMember({ ...cached, nickname: member.nickname, avatar: member.avatar })
      }
      this.setData({
        nickname: member.nickname,
        originalNickname: member.nickname,
        avatar: getMemberAvatar(member.avatar),
        avatarDraft: '',
      })
      wx.showToast({ title: '已保存', icon: 'success' })
      wx.navigateBack({ fail: () => wx.switchTab({ url: '/pages/my/index' }) })
    } catch (error) {
      wx.showToast({ title: error instanceof Error ? error.message : '保存失败，请重试', icon: 'none' })
    } finally {
      this.setData({ saving: false })
    }
  },
})
