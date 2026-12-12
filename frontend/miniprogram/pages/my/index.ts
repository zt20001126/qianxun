/** 「我的」页面：展示会员名片、拨号入口和退出登录操作。 */
import { fadeCustomNavigation } from '../../utils/navigation-fade'
import { getMemberTierIcon, getMyMember } from '../../services/member'
import type { AppMember } from '../../types/member'
import { callBusinessPhone } from '../../utils/business-contact'
import { clearSession, getSavedMember, getValidToken } from '../../utils/session'
import { clearPendingInvitation } from '../../utils/invitation'
import { DEFAULT_AVATAR_PATH, PAGE_PHOTOS } from '../../config'
import { getMemberAvatar } from '../../utils/member-avatar'

interface MyPageData {
  nickname: string
  avatar: string
  maskedPhone: string
  levelLabel: string
  levelIcon: string
  profileRefreshFailed: boolean
  profileRefreshing: boolean
  statusBarHeight: number
  navigationHeight: number
  navigationBackgroundOpacity: number
}

function getPhoneSuffix(phone: string): string {
  const digits = phone.replace(/\D/g, '')
  return digits.slice(-4) || '----'
}

function maskPhone(phone: string): string {
  if (/^\d{3}\*{4}\d{4}$/.test(phone)) return phone
  const digits = phone.replace(/\D/g, '')
  return digits.length === 11 ? `${digits.slice(0, 3)}****${digits.slice(-4)}` : phone
}

function formatLevelLabel(level: string): string {
  const labelMap: Record<string, string> = {
    普通: '普通会员',
    银: '银卡会员',
    银卡: '银卡会员',
    金: '金卡会员',
    金卡: '金卡会员',
    钻石: '钻石会员',
  }
  return labelMap[level] || (level.endsWith('会员') ? level : `${level}会员`)
}

/** 资料请求失败时沿用本地成长积分计算等级。 */
function getCachedLevel(growthPoints: number): string {
  if (growthPoints >= 1500) return '钻石'
  if (growthPoints >= 1000) return '金'
  if (growthPoints >= 500) return '银'
  return '普通'
}

function toPageData(member: Pick<AppMember, 'phone' | 'level' | 'nickname' | 'avatar'>) {
  return {
    nickname: member.nickname || getPhoneSuffix(member.phone),
    avatar: getMemberAvatar(member.avatar),
    maskedPhone: maskPhone(member.phone),
    levelLabel: formatLevelLabel(member.level),
    levelIcon: getMemberTierIcon(member.level),
  }
}

Page({
  onPageScroll: fadeCustomNavigation,

  data: {
    myScene: PAGE_PHOTOS.myScene,
    profileFooter: PAGE_PHOTOS.profileFooter,
    memberCard: PAGE_PHOTOS.memberCard,
    nickname: '',
    avatar: DEFAULT_AVATAR_PATH,
    maskedPhone: '',
    levelLabel: '',
    levelIcon: '',
    profileRefreshFailed: false,
    profileRefreshing: false,
    statusBarHeight: 0,
    navigationHeight: 44,
    navigationBackgroundOpacity: 0,
  } as MyPageData,

  openingPage: false,
  profileRequest: 0,

  onLoad() {
    // 以系统状态栏和胶囊位置计算导航高度，避免遮挡原生控件。
    const system = wx.getSystemInfoSync()
    const statusBarHeight = system.statusBarHeight || 0
    const capsule = wx.getMenuButtonBoundingClientRect()
    const navigationHeight = capsule.height ? (capsule.top - statusBarHeight) * 2 + capsule.height : 44
    this.setData({ statusBarHeight, navigationHeight })
  },

  onShow() {
    this.openingPage = false
    if (!getValidToken()) {
      wx.switchTab({ url: '/pages/home/index', success: () => wx.navigateTo({ url: '/pages/login/index' }) })
      return
    }
    void this.loadMemberProfile()
  },

  async loadMemberProfile() {
    const profileRequest = ++this.profileRequest
    this.setData({ profileRefreshing: true })
    // 返回个人信息页时，先显示刚保存的本地资料，再向服务端刷新。
    const savedMember = getSavedMember()
    if (savedMember) {
      this.setData(toPageData({
        ...savedMember,
        level: getCachedLevel(savedMember.growth_points),
      }))
    }
    try {
      const member = await getMyMember()
      if (profileRequest === this.profileRequest) this.setData({ ...toPageData(member), profileRefreshFailed: false })
    } catch {
      if (profileRequest !== this.profileRequest) return
      if (getSavedMember()) {
        this.setData({ profileRefreshFailed: true })
        return
      }
      clearSession()
      wx.reLaunch({ url: '/pages/login/index' })
    } finally {
      if (profileRequest === this.profileRequest) this.setData({ profileRefreshing: false })
    }
  },

  /** 重试读取会员资料，避免重复提交刷新请求。 */
  onProfileRetry() {
    if (!this.data.profileRefreshing) void this.loadMemberProfile()
  },

  onAvatarError() {
    if (this.data.avatar !== DEFAULT_AVATAR_PATH) this.setData({ avatar: DEFAULT_AVATAR_PATH })
  },

  onPersonalInfoTap() {
    this.openEntry('/pages/personal-info/index')
  },

  onProfileTap() {
    this.openEntry('/pages/member-center/index', true)
  },

  onContactTap() {
    callBusinessPhone()
  },

  /** 打开意见反馈表单。 */
  onFeedbackTap() {
    this.openEntry('/pages/feedback/index')
  },

  onInvitationTap() {
    this.openEntry('/pages/invitation/index')
  },

  onRoomOrdersTap() {
    this.openEntry('/pages/orders/index')
  },

  onMallOrdersTap() {
    this.openEntry('/pages/mall-orders/index')
  },

  /** 一次只打开一个入口，返回或打开失败后可再次点击。 */
  openEntry(url: string, tab = false) {
    if (this.openingPage) return
    this.openingPage = true
    const options = {
      url,
      fail: () => {
        this.openingPage = false
        wx.showToast({ title: '页面未打开，请再试一次', icon: 'none' })
      },
    }
    if (tab) wx.switchTab(options)
    else wx.navigateTo(options)
  },

  onLogoutTap() {
    clearPendingInvitation()
    clearSession()
    wx.switchTab({ url: '/pages/home/index' })
  },
})
