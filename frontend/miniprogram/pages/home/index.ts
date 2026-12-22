/** 小程序首页：展示水乡品牌视觉、行程选择和导览入口。 */
import { PAGE_PHOTOS, PROMO_VIDEO_URL } from '../../config'
import { fadeCustomNavigation } from '../../utils/navigation-fade'
import { homeShare } from '../../utils/share'
import { listRooms } from '../../services/rooms'
import type { AppRoomSummary } from '../../types/room'
import { addDays, daysBetween, getBookingDateWindow } from '../../utils/stay-date'

interface GuideContent {
  tag?: string
  title: string
  body: string
  extra?: string
}

interface HomePageData {
  heroReady: boolean
  statusBarHeight: number
  navigationHeight: number
  navigationBackgroundOpacity: number
  today: string
  maxDate: string
  lastCheckInDate: string
  checkIn: string
  checkOut: string
  checkInLabel: string
  checkOutLabel: string
  checkInWeek: string
  checkOutWeek: string
  nights: number
  roomCount: number
  searchButtonLabel: string
  roomsLoading: boolean
  roomsError: string
  calendarVisible: boolean
  guideVisible: boolean
  guide: GuideContent
  promoVideo: string
  promoPoster: string
  promoPlaying: boolean
}

const GUIDE_CONTENT: Record<string, GuideContent> = {
  around: {
    tag: '古镇漫游',
    title: '百间楼周边',
    body: '附近可游览百间楼、张静江故居和东大街，沿河感受古镇水乡风貌。文保建筑开放与售票信息以景区公告为准。',
    extra: '南浔古镇东北片区',
  },
  rooms: {
    tag: '雅居一览',
    title: '查看客房与设施',
    body: '芊浔民宿设有六间客房。选择入住与退房日期后，可查询整段行程的可订房间；床型、面积与设施请查看对应房间详情。',
    extra: '点击“查询房间”查看当前日期可订房型',
  },
}

import { consumePendingInvitation } from '../../utils/invitation'

Page({
  ...homeShare,
  onPageScroll: fadeCustomNavigation,

  data: {
    baijianlouHero: PAGE_PHOTOS.baijianlouHero,
    heroReady: false,
    promoVideo: PROMO_VIDEO_URL,
    promoPoster: PAGE_PHOTOS.promoCover,
    promoPlaying: false,
    statusBarHeight: 0,
    navigationHeight: 44,
    navigationBackgroundOpacity: 0,
    today: '',
    maxDate: '',
    lastCheckInDate: '',
    checkIn: '',
    checkOut: '',
    checkInLabel: '',
    checkOutLabel: '',
    checkInWeek: '',
    checkOutWeek: '',
    nights: 0,
    roomCount: 0,
    searchButtonLabel: '查询房间（0间可订）',
    roomsLoading: false,
    roomsError: '',
    calendarVisible: false,
    guideVisible: false,
    guide: { tag: '', title: '', body: '', extra: '' },
  } as HomePageData,

  roomLoadSequence: 0,

  // 水乡实景加载后再显示小船，避免弱网下船浮在空白背景上。
  onHeroLoad() {
    this.setData({ heroReady: true })
  },

  onShow() {
    // 朋友圈单页没有正式登录态，进入小程序后再重试绑定。
    if (wx.getEnterOptionsSync?.().scene !== 1154) void consumePendingInvitation()
    // 从预订或订单页面返回时，重新查询当前行程的可订数量。
    return this.loadAvailableRooms(this.data.checkIn, this.data.checkOut)
  },

  onLoad() {
    // 按状态栏和微信胶囊的实际位置计算首页导航占位。
    const statusBarHeight = wx.getSystemInfoSync().statusBarHeight || 0
    const capsule = wx.getMenuButtonBoundingClientRect()
    const navigationHeight = capsule.height ? (capsule.top - statusBarHeight) * 2 + capsule.height : 44
    const { today, lastSelectableDate, lastCheckInDate } = getBookingDateWindow()
    const checkOut = addDays(today, 1)
    this.setData({
      statusBarHeight,
      navigationHeight,
      today,
      maxDate: lastSelectableDate,
      lastCheckInDate,
      checkIn: today,
      checkOut,
      checkInLabel: formatMonthDay(today),
      checkOutLabel: formatMonthDay(checkOut),
      checkInWeek: formatWeek(today),
      checkOutWeek: formatWeek(checkOut),
      nights: 1,
    })
  },

  onPullDownRefresh() {
    void this.loadAvailableRooms(this.data.checkIn, this.data.checkOut)
      .finally(() => wx.stopPullDownRefresh())
  },

  /** 离开首页时卸载播放器，避免后台继续播放。 */
  onHide() {
    this.setData({ promoPlaying: false })
  },

  /** 用户主动点击后再加载宣传视频。 */
  onPromoPlay() {
    this.setData({ promoPlaying: true })
  },

  /** 播放失败时恢复封面，允许用户重试。 */
  onPromoError() {
    this.setData({ promoPlaying: false })
    wx.showToast({ title: '视频加载失败，请稍后重试', icon: 'none' })
  },

  async loadAvailableRooms(checkIn: string, checkOut: string) {
    const sequence = ++this.roomLoadSequence
    this.setData({ roomsLoading: true, roomsError: '' })
    try {
      const rooms: AppRoomSummary[] = await listRooms(checkIn, checkOut)
      if (sequence !== this.roomLoadSequence) return
      this.setData({
        roomCount: rooms.length,
        searchButtonLabel: '查询房间（' + rooms.length + '间可订）',
      })
    } catch (error) {
      if (sequence !== this.roomLoadSequence) return
      this.setData({
        roomCount: 0,
        searchButtonLabel: '查询房间（0间可订）',
        roomsError: error instanceof Error ? error.message : '房态读取失败',
      })
    } finally {
      if (sequence === this.roomLoadSequence) this.setData({ roomsLoading: false })
    }
  },

  onCalendarOpen() {
    this.setData({ calendarVisible: true })
  },

  onCalendarClose() {
    this.setData({ calendarVisible: false })
  },

  async onCalendarConfirm(event: WechatMiniprogram.CustomEvent<{ checkIn: string; checkOut: string }>) {
    const { checkIn, checkOut } = event.detail
    this.setData({
      calendarVisible: false,
      checkIn,
      checkOut,
      checkInLabel: formatMonthDay(checkIn),
      checkOutLabel: formatMonthDay(checkOut),
      checkInWeek: formatWeek(checkIn),
      checkOutWeek: formatWeek(checkOut),
      nights: daysBetween(checkIn, checkOut),
    })
    await this.loadAvailableRooms(checkIn, checkOut)
  },

  onSearchTap() {
    if (!this.data.checkIn || !this.data.checkOut || this.data.checkOut <= this.data.checkIn) {
      wx.showToast({ title: '请选择有效的入住和退房日期', icon: 'none' })
      return
    }
    const query = '?check_in=' + encodeURIComponent(this.data.checkIn)
      + '&check_out=' + encodeURIComponent(this.data.checkOut)
    wx.navigateTo({ url: '/pages/rooms/index' + query })
  },

  onGuideTap(event: WechatMiniprogram.TouchEvent) {
    const type = String(event.currentTarget.dataset.type)
    if (type === 'around') {
      wx.navigateTo({ url: '/pages/around-guide/index' })
      return
    }
    if (type === 'intro') {
      wx.navigateTo({ url: '/pages/inn-intro/index' })
      return
    }
    const guide = GUIDE_CONTENT[type]
    if (guide) this.setData({ guide, guideVisible: true })
  },

  onGuideClose() {
    this.setData({ guideVisible: false })
  },

  noop() {},

  onMyOrdersTap() {
    wx.navigateTo({ url: '/pages/orders/index' })
  },

  onLogoutTap() {
    wx.reLaunch({ url: '/pages/login/index' })
  },
})

function formatMonthDay(date: string): string {
  const [, month, day] = date.split('-')
  return Number(month) + '月' + Number(day) + '日'
}

function formatWeek(date: string): string {
  const [year, month, day] = date.split('-').map(Number)
  return ['周日', '周一', '周二', '周三', '周四', '周五', '周六'][
    new Date(Date.UTC(year, month - 1, day)).getUTCDay()
  ]
}
