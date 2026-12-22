import { PAGE_PHOTOS } from '../../config'
import { fadeNativeNavigation } from '../../utils/navigation-fade'
import { enterInvitation, isInvitationCode } from '../../utils/invitation'
import { invitationTimeline } from '../../utils/share'
import { getInvitationCode, getInvitations } from '../../services/invitation'
import type { InvitationRecord } from '../../types/invitation'

interface DisplayRecord extends InvitationRecord { displayTime: string }

Page({
  onPageScroll: fadeNativeNavigation,

  data: {
    baijianlouHero: PAGE_PHOTOS.baijianlouHero,
    preview: false,
    code: '',
    records: [] as DisplayRecord[],
    total: 0,
    page: 1,
    loading: false,
    loadingMore: false,
    error: '',
  },
  onLoad(options: Record<string, string | undefined>) {
    wx.hideShareMenu({ menus: ['shareAppMessage', 'shareTimeline'] })
    const entry = wx.getEnterOptionsSync()
    // 朋友圈单页与正式小程序的存储隔离，预览时不读取登录态或个人邀请记录。
    if (entry.scene === 1154) {
      this.setData({ preview: true })
      return
    }
    // 场景值会延续到后续站内导航，只有本页作为启动页时才读取入口参数。
    const fromTimeline = entry.scene === 1155 && entry.path === 'pages/invitation/index'
      && getCurrentPages().length === 1
    if (options.code !== undefined || fromTimeline) {
      this.setData({ preview: true })
      const code = options.code ?? entry.query?.code ?? ''
      if (isInvitationCode(code)) enterInvitation(code)
      else wx.switchTab({ url: '/pages/home/index' })
    }
  },
  // 返回页面时刷新完成状态，避免停留期间订单完成后仍显示旧状态。
  onShow() {
    if (!this.data.preview) void this.load()
  },
  async load() {
    if (this.data.preview || this.data.loading) return
    // 刷新期间不允许分享上次会话的标识。
    wx.hideShareMenu({ menus: ['shareAppMessage', 'shareTimeline'] })
    this.setData({ loading: true, error: '', code: '', records: [], total: 0 })
    try {
      const [code, result] = await Promise.all([getInvitationCode(), getInvitations(1)])
      if (!isInvitationCode(code.invite_code)) throw new Error('邀请标识无效')
      this.setData({ code: code.invite_code, records: this.format(result.list), total: result.total, page: 1 })
      wx.showShareMenu({ menus: ['shareAppMessage', 'shareTimeline'] })
    } catch {
      this.setData({ error: '加载失败，请稍后重试' })
    } finally { this.setData({ loading: false }) }
  },
  format(records: InvitationRecord[]): DisplayRecord[] {
    return records.map(item => ({ ...item, displayTime: item.bound_at.replace('T', ' ').slice(0, 16) }))
  },
  async onReachBottom() {
    if (this.data.loadingMore || this.data.loading || this.data.error || this.data.records.length >= this.data.total) return
    this.setData({ loadingMore: true })
    try {
      const result = await getInvitations(this.data.page + 1)
      this.setData({ records: this.data.records.concat(this.format(result.list)), total: result.total, page: result.page })
    } catch { wx.showToast({ title: '加载失败，请稍后重试', icon: 'none' }) }
    finally { this.setData({ loadingMore: false }) }
  },
  onShareAppMessage() {
    return { title: '好友邀你来芊浔民宿', path: `/pages/invitation-entry/index?code=${this.data.code}`,
      imageUrl: PAGE_PHOTOS.baijianlouHero }
  },
  onShareTimeline() {
    return invitationTimeline(this.data.code)
  },
})
