/** 可订房间列表：按完整入住区间展示后端返回的房源。 */
import { PAGE_PHOTOS } from '../../config'
import { fadeNativeNavigation } from '../../utils/navigation-fade'
import { roomsShare } from '../../utils/share'
import { getRoomDetail, listRooms } from '../../services/rooms'
import type { AppRoomSummary } from '../../types/room'
import { addDays, daysBetween, getBookingDateWindow } from '../../utils/stay-date'
import { averageRoomNightlyPrice } from '../../utils/money'

interface ListedRoom extends AppRoomSummary {
  areaLabel: string
  priceLabel: string
}

interface RoomsPageData {
  rooms: ListedRoom[]
  checkIn: string
  checkOut: string
  checkInLabel: string
  checkOutLabel: string
  checkInWeek: string
  checkOutWeek: string
  nights: number
  loading: boolean
  errorMessage: string
  calendarVisible: boolean
}

Page({
  ...roomsShare,
  onPageScroll: fadeNativeNavigation,

  data: {
    roomsDecoration: PAGE_PHOTOS.roomsDecoration,
    rooms: [],
    checkIn: '',
    checkOut: '',
    checkInLabel: '',
    checkOutLabel: '',
    checkInWeek: '',
    checkOutWeek: '',
    nights: 0,
    loading: true,
    errorMessage: '',
    calendarVisible: false,
  } as RoomsPageData,

  loadSequence: 0,
  openingDetail: false,

  onLoad(options: Record<string, string | undefined>) {
    const window = getBookingDateWindow()
    const requestedIn = options.check_in || window.today
    const requestedOut = options.check_out || addDays(requestedIn, 1)
    const validRange = requestedIn >= window.today
      && requestedIn <= window.lastCheckInDate
      && requestedOut > requestedIn
      && requestedOut <= window.lastSelectableDate
    const checkIn = validRange ? requestedIn : window.today
    const checkOut = validRange ? requestedOut : addDays(checkIn, 1)
    this.setData({
      checkIn,
      checkOut,
      checkInLabel: formatMonthDay(checkIn),
      checkOutLabel: formatMonthDay(checkOut),
      checkInWeek: formatWeek(checkIn),
      checkOutWeek: formatWeek(checkOut),
      nights: daysBetween(checkIn, checkOut),
    })
  },

  // 返回列表时，重新检查原行程的锁房、支付和退款结果。
  onShow() {
    this.openingDetail = false
    return this.loadRooms()
  },

  onUnload() {
    this.loadSequence++
  },

  async loadRooms() {
    const loadSequence = ++this.loadSequence
    const { checkIn, checkOut, nights } = this.data
    // 同一行程保留已挂载的卡片，由原生页面维持滚动位置。
    this.setData({ loading: !this.data.rooms.length, errorMessage: '' })
    try {
      const summaries = await listRooms(checkIn, checkOut)
      if (loadSequence !== this.loadSequence) return
      const previousAreas = new Map(this.data.rooms.map(room => [room.id, room.areaLabel]))
      const rooms = summaries.map(room => {
        const price = room.room_amount != null && nights > 1
          ? averageRoomNightlyPrice(room.room_amount, nights)
          : (room.room_amount ?? room.price)
        return { ...room, priceLabel: price === null ? '—' : formatPrice(price), areaLabel: previousAreas.get(room.id) ?? '—' }
      })
      this.setData({ rooms, loading: false })
      // 各间房独立补全面积，慢响应不能覆盖新行程中的同一行。
      await Promise.all(rooms.map(async (room, index) => {
        if (room.areaLabel !== '—') return
        try {
          const { area } = await getRoomDetail(room.id)
          if (area && loadSequence === this.loadSequence) {
            this.setData({ [`rooms[${index}].areaLabel`]: area + '㎡' })
          }
        } catch {
          // 面积读取失败时保留占位，房间仍可正常查看。
        }
      }))
    } catch (error) {
      if (loadSequence !== this.loadSequence) return
      this.setData({
        rooms: [],
        loading: false,
        errorMessage: error instanceof Error ? error.message : '可订房间读取失败',
      })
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
    const changed = checkIn !== this.data.checkIn || checkOut !== this.data.checkOut
    this.setData({
      // 日期标题与旧报价一次更新，避免短暂显示上一行程的价格。
      ...(changed ? { rooms: [], loading: true, errorMessage: '' } : {}),
      calendarVisible: false,
      checkIn,
      checkOut,
      checkInLabel: formatMonthDay(checkIn),
      checkOutLabel: formatMonthDay(checkOut),
      checkInWeek: formatWeek(checkIn),
      checkOutWeek: formatWeek(checkOut),
      nights: daysBetween(checkIn, checkOut),
    })
    await this.loadRooms()
  },

  onRoomTap(event: WechatMiniprogram.TouchEvent) {
    const roomId = Number(event.currentTarget.dataset.roomId)
    const room = this.data.rooms.find(item => item.id === roomId)
    if (!room || this.openingDetail) return
    this.openingDetail = true
    const query = '?id=' + roomId
      + '&check_in=' + encodeURIComponent(this.data.checkIn)
      + '&check_out=' + encodeURIComponent(this.data.checkOut)
    // 只传首屏所需的展示信息，详情和行程报价仍由详情页读取。
    wx.navigateTo({
      url: '/pages/room-detail/index' + query,
      success: ({ eventChannel }) => eventChannel.emit('roomPreview', {
        id: room.id, name: room.name, cover: room.images[0] || '',
      }),
      fail: () => {
        this.openingDetail = false
        wx.showToast({ title: '房间详情未打开，请重试', icon: 'none' })
      },
    })
  },

  noop() {},
})

function formatPrice(price: string): string {
  return price.replace(/\.00$/, '')
}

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

