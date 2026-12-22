import { PAGE_PHOTOS } from '../../config'
import { fadeCustomNavigation } from '../../utils/navigation-fade'
import { locationShare } from '../../utils/share'

/** 按到店顺序展示巷口和民宿门口的两张实拍图。 */
const photos = [
  { title: '宝善街巷口', src: PAGE_PHOTOS.innLane },
  { title: '芊浔民舍门口', src: PAGE_PHOTOS.innEntrance },
]

Page({
  ...locationShare,
  data: {
    photos,
    preview: null as (typeof photos)[number] | null,
    statusBarHeight: 0,
    navigationHeight: 44,
    navigationBackgroundOpacity: 0,
  },

  onPageScroll: fadeCustomNavigation,

  /** 自定义导航栏与微信右上角胶囊垂直对齐。 */
  onLoad() {
    const { statusBarHeight = 0 } = wx.getWindowInfo()
    const capsule = wx.getMenuButtonBoundingClientRect()
    const navigationHeight = Math.max(44, capsule.height + Math.max(0, capsule.top - statusBarHeight) * 2)
    this.setData({ statusBarHeight, navigationHeight })
  },

  /** 直接进入详情时也可从返回按钮打开交通概览。 */
  onBackTap() {
    if (getCurrentPages().length > 1) {
      wx.navigateBack({ delta: 1 })
      return
    }

    wx.redirectTo({ url: '/packages/traffic-guide-2/index' })
  },

  /** 放大查看分包内的实拍图片。 */
  onPreviewPhoto(event: WechatMiniprogram.TouchEvent) {
    const photo = photos[Number(event.currentTarget.dataset.index)]
    if (photo) this.setData({ preview: photo })
  },

  /** 关闭预览，返回详情页原来的浏览位置。 */
  onClosePreview() {
    this.setData({ preview: null })
  },
})
