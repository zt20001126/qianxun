/** 南浔周边游玩页：展示用户提供的古镇一日游路线图。 */
import { fadeNativeNavigation } from '../../utils/navigation-fade'
import { NANXUN_GUIDE_IMAGE } from '../../config'

Page({
  onPageScroll: fadeNativeNavigation,

  data: {
    guideImage: NANXUN_GUIDE_IMAGE,
  },

  /** 打开原图预览，支持微信内置的缩放和拖动。 */
  onPreviewGuide() {
    wx.previewImage({
      current: NANXUN_GUIDE_IMAGE,
      urls: [NANXUN_GUIDE_IMAGE],
    })
  },
})
