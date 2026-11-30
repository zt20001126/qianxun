/** 「我的」页面：展示会员名片、拨号入口和退出登录操作。 */
import { fadeCustomNavigation } from '../../utils/navigation-fade'
import { getMemberTierIcon, getMyMember } from '../../services/member'
import type { AppMember } from '../../types/member'
import { callBusinessPhone } from '../../utils/business-contact'
import { clearSession, getSavedMember, getValidToken } from '../../utils/session'
import { clearPendingInvitation } from '../../utils/invitation'

interface MyPageData {
  nickname: string
  maskedPhone: string
  levelLabel: string
  levelIcon: string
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

function toPageData(member: Pick<AppMember, 'phone' | 'level'>): Pick<MyPageData, 'nickname' | 'maskedPhone' | 'levelLabel' | 'levelIcon'> {
  return {
    nickname: `尾号 ${getPhoneSuffix(member.phone)}`,
    maskedPhone: maskPhone(member.phone),
    levelLabel: formatLevelLabel(member.level),
    levelIcon: getMemberTierIcon(member.level),
  }
}

Page({
  onPageScroll: fadeCustomNavigation,

  data: {
    nickname: '',
    maskedPhone: '',
    levelLabel: '',
    levelIcon: '',
    statusBarHeight: 0,
    navigationHeight: 44,
    navigationBackgroundOpacity: 0,
  } as MyPageData,

  openingPage: false,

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
      wx.reLaunch({ url: '/pages/login/index' })
      return
    }
    void this.loadMemberProfile()
  },

  async loadMemberProfile() {
    try {
      const member = await getMyMember()
      this.setData(toPageData(member))
    } catch {
      const savedMember = getSavedMember()
      if (!savedMember) {
        clearSession()
        wx.reLaunch({ url: '/pages/login/index' })
        return
      }
      this.setData(toPageData({
        phone: savedMember.phone,
        level: getCachedLevel(savedMember.growth_points),
      }))
    }
  },

  onProfileTap() {
    this.openEntry('/pages/member-center/index', true)
  },

  onContactTap() {
    callBusinessPhone()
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
    wx.reLaunch({ url: '/pages/login/index' })
  },
})
