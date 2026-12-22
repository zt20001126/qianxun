/** 南浔周边游玩：保留导览地图，并按分类展示图文与中文讲解。 */
import { fadeNativeNavigation } from '../../utils/navigation-fade'
import { guideShare } from '../../utils/share'
import { NANXUN_GUIDE_IMAGE } from '../../config'
import { GUIDE_CATEGORIES, GUIDE_ITEMS } from './guide-data'

const MAP_COLLAPSE_DISTANCE = 48
const CATEGORY_SWIPE_DISTANCE = 50
let audio: WechatMiniprogram.InnerAudioContext | null = null
let activeId = ''

/** 切换条目或离开页面时释放播放器。 */
function releaseAudio() {
  const previous = audio
  audio = null
  activeId = ''
  if (previous) {
    previous.stop()
    previous.destroy()
  }
}

Page({
  ...guideShare,
  scrollTop: 0,
  mapCollapseAnchor: 0,
  touchStartX: 0,
  touchStartY: 0,
  cardTouchStartX: 0,
  cardTouchStartY: 0,
  cardTouchCategory: -1,
  cardTouchIndex: -1,
  data: {
    guideImage: NANXUN_GUIDE_IMAGE,
    mapExpanded: true,
    categories: GUIDE_CATEGORIES.map(category => ({
      ...category,
      items: GUIDE_ITEMS.filter(item => item.category === category.id),
    })),
    categoryIndex: 0,
    currentIndex: 0,
    cardHeight: 0,
    directoryOpen: false,
    activeId: '',
    audioState: 'idle' as 'idle' | 'loading' | 'playing' | 'paused',
    failedImages: {} as Record<string, boolean>,
  },

  /** 向下浏览一定距离后收起地图，并保持内容从页面顶部可见。 */
  onPageScroll(event: WechatMiniprogram.Page.IPageScrollOption) {
    fadeNativeNavigation.call(this, event)
    const scrollTop = Math.max(0, event.scrollTop)
    if (scrollTop < this.scrollTop) this.mapCollapseAnchor = scrollTop
    this.scrollTop = scrollTop
    if (this.data.mapExpanded && scrollTop - this.mapCollapseAnchor >= MAP_COLLAPSE_DISTANCE) {
      this.collapseMapAfterScroll()
    }
  },

  /** 记录触摸起点，兼容页面滚动事件未及时触发的情况。 */
  onPageTouchStart(event: WechatMiniprogram.TouchEvent) {
    if (!event.touches.length) return
    this.touchStartX = event.touches[0].clientX
    this.touchStartY = event.touches[0].clientY
  },

  /** 仅识别向上滑动浏览页面，横向切换卡片不触发收起。 */
  onPageTouchEnd(event: WechatMiniprogram.TouchEvent) {
    if (!this.data.mapExpanded || this.data.directoryOpen || !event.changedTouches.length) return
    const dx = event.changedTouches[0].clientX - this.touchStartX
    const dy = this.touchStartY - event.changedTouches[0].clientY
    if (dy >= MAP_COLLAPSE_DISTANCE && dy > Math.abs(dx)) this.collapseMapAfterScroll()
  },

  /** 自动收起后将地图入口和内容定位到页面顶部。 */
  collapseMapAfterScroll() {
    if (!this.data.mapExpanded) return
    this.setData({ mapExpanded: false }, () => {
      this.scrollTop = 0
      this.mapCollapseAnchor = 0
      wx.pageScrollTo({ scrollTop: 0, duration: 0 })
    })
  },

  /** 手动收起地图。 */
  onCollapseMap() {
    this.setData({ mapExpanded: false })
  },

  /** 手动展开后，从当前位置重新计算下滑距离。 */
  onExpandMap() {
    this.mapCollapseAnchor = this.scrollTop
    this.setData({ mapExpanded: true })
  },

  onReady() {
    this.measureCard()
  },

  onResize() {
    this.measureCard()
  },

  /** 按所有条目的实际排版取最高值，窗口变化时重新计算。 */
  measureCard() {
    wx.nextTick(() => {
      this.createSelectorQuery().selectAll('.measure-entry').boundingClientRect(rects => {
        if (!Array.isArray(rects) || !rects.length) return
        const height = Math.ceil(Math.max(...rects.map(rect => rect.height)))
        if (height > 0 && height !== this.data.cardHeight) this.setData({ cardHeight: height })
      }).exec()
    })
  },

  /** 打开现有路线图原图。 */
  onPreviewGuide() {
    wx.previewImage({ current: NANXUN_GUIDE_IMAGE, urls: [NANXUN_GUIDE_IMAGE] })
  },

  /** 查看当前条目的图片原图。 */
  onPreviewEntry(event: WechatMiniprogram.TouchEvent) {
    const id = event.currentTarget.dataset.id as string
    const item = GUIDE_ITEMS.find(entry => entry.id === id)
    if (!item || this.data.failedImages[id]) return
    wx.previewImage({ current: item.imageUrl, urls: [item.imageUrl] })
  },

  /** 切换分类时从第一张卡片开始，并停止当前讲解。 */
  onSelectCategory(event: WechatMiniprogram.TouchEvent) {
    const id = event.currentTarget.dataset.id as string
    const index = this.data.categories.findIndex(item => item.id === id)
    this.selectCategory(index)
  },

  /** 统一处理分类切换及语音清理。 */
  selectCategory(index: number, showLast = false) {
    if (index < 0 || index >= this.data.categories.length || index === this.data.categoryIndex) return
    const currentIndex = showLast ? this.data.categories[index].items.length - 1 : 0
    releaseAudio()
    this.setData({ categoryIndex: index, currentIndex, directoryOpen: false, activeId: '', audioState: 'idle' })
  },

  /** 记录手势开始时的卡片，避免滑到末项的同一次手势跨分类。 */
  onCardTouchStart(event: WechatMiniprogram.TouchEvent) {
    if (event.touches.length !== 1) { this.cardTouchCategory = -1; return }
    this.cardTouchStartX = event.touches[0].clientX
    this.cardTouchStartY = event.touches[0].clientY
    this.cardTouchCategory = this.data.categoryIndex
    this.cardTouchIndex = this.data.currentIndex
  },

  /** 分类首尾继续滑动时进入相邻分类对应的边界卡片。 */
  onCardTouchEnd(event: WechatMiniprogram.TouchEvent) {
    if (event.changedTouches.length !== 1 || this.cardTouchCategory !== this.data.categoryIndex) return
    const category = this.data.categories[this.cardTouchCategory]
    const dx = this.cardTouchStartX - event.changedTouches[0].clientX
    const dy = Math.abs(this.cardTouchStartY - event.changedTouches[0].clientY)
    if (this.cardTouchIndex === category.items.length - 1 && this.data.currentIndex === this.cardTouchIndex
        && dx >= CATEGORY_SWIPE_DISTANCE && dx > dy) {
      this.selectCategory(this.cardTouchCategory + 1)
    } else if (this.cardTouchIndex === 0 && this.data.currentIndex === 0
        && -dx >= CATEGORY_SWIPE_DISTANCE && -dx > dy) {
      this.selectCategory(this.cardTouchCategory - 1, true)
    }
    this.cardTouchCategory = -1
  },

  /** 滑动卡片时停止上一条讲解。 */
  onCardChange(event: WechatMiniprogram.SwiperChange) {
    const index = event.detail.current
    if (index === this.data.currentIndex) return
    releaseAudio()
    this.setData({ currentIndex: index, activeId: '', audioState: 'idle' })
  },

  /** 打开包含所有分类的目录。 */
  onOpenDirectory() {
    this.setData({ directoryOpen: true })
  },

  /** 关闭目录。 */
  onCloseDirectory() {
    this.setData({ directoryOpen: false })
  },

  /** 从目录定位到指定卡片。 */
  onSelectEntry(event: WechatMiniprogram.TouchEvent) {
    const index = Number(event.currentTarget.dataset.index)
    const categoryIndex = Number(event.currentTarget.dataset.categoryIndex)
    if (!Number.isInteger(categoryIndex) || categoryIndex < 0 || categoryIndex >= this.data.categories.length) return
    const items = this.data.categories[categoryIndex].items
    if (!Number.isInteger(index) || index < 0 || index >= items.length) return
    if (categoryIndex !== this.data.categoryIndex || index !== this.data.currentIndex) {
      releaseAudio()
      this.setData({ activeId: '', audioState: 'idle' })
    }
    this.setData({ categoryIndex, currentIndex: index, directoryOpen: false })
  },

  /** 阻止目录内部点击关闭弹层。 */
  onDirectoryTap() {
  },

  /** 播放、暂停或继续播放所选条目的讲解。 */
  onToggleAudio(event: WechatMiniprogram.TouchEvent) {
    const id = event.currentTarget.dataset.id as string
    const item = GUIDE_ITEMS.find(entry => entry.id === id)
    if (!item) return
    if (activeId === id && audio) {
      if (this.data.audioState === 'loading') return
      if (this.data.audioState === 'playing') audio.pause()
      else audio.play()
      return
    }
    releaseAudio()
    const player = wx.createInnerAudioContext()
    audio = player
    activeId = id
    this.setData({ activeId: id, audioState: 'loading' })
    player.onPlay(() => { if (audio === player) this.setData({ audioState: 'playing' }) })
    player.onPause(() => { if (audio === player) this.setData({ audioState: 'paused' }) })
    player.onEnded(() => {
      if (audio !== player) return
      releaseAudio()
      this.setData({ activeId: '', audioState: 'idle' })
    })
    player.onError(() => {
      if (audio !== player) return
      releaseAudio()
      this.setData({ activeId: '', audioState: 'idle' })
      wx.showToast({ title: '音频加载失败，请重试', icon: 'none' })
    })
    player.src = item.audioUrl
    player.play()
  },

  /** 图片无法加载时保留文字，并提示用户。 */
  onImageError(event: WechatMiniprogram.BaseEvent) {
    const id = event.currentTarget.dataset.id as string
    this.setData({ failedImages: { ...this.data.failedImages, [id]: true } })
  },

  onHide() {
    releaseAudio()
    this.setData({ activeId: '', audioState: 'idle', directoryOpen: false })
  },

  onUnload() {
    releaseAudio()
  },
})
