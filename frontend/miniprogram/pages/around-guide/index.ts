/** 南浔周边游玩页：展示用户提供的古镇一日游路线图。 */
import { fadeNativeNavigation } from '../../utils/navigation-fade'
import { GUIDE_IMAGE_BASE_URL } from '../../config'

/** 周边游玩使用独立地图，避免影响坐船路线图。 */
const AROUND_GUIDE_IMAGE = GUIDE_IMAGE_BASE_URL + 'nanxun-guide-map-f5d6b777e95941cb.webp'

Page({
  onPageScroll: fadeNativeNavigation,

  data: {
    guideImage: AROUND_GUIDE_IMAGE,
  },

  /** 打开原图预览，支持微信内置的缩放和拖动。 */
  onPreviewGuide() {
    wx.previewImage({
      current: AROUND_GUIDE_IMAGE,
      urls: [AROUND_GUIDE_IMAGE],
    })
  },
})
