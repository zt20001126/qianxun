/** 停车场导览展示从民宿步行到免费停车场与打车点的实拍路线。 */
import { fadeNativeNavigation } from '../../utils/navigation-fade'
import { GUIDE_IMAGE_BASE_URL } from '../../config'

const assetDirectory = '/packages/parking-guide/assets/'
const walkSteps = [
  {
    title: '从民宿出门左转',
    description: '左转后沿石板路直走一段。',
    photo: GUIDE_IMAGE_BASE_URL + 'parking-walk-1-b197dd2ac63a5efd.jpg',
    arrow: assetDirectory + 'turn-left.svg',
    marker: '左转后直走',
  },
  {
    title: '走右手边的石拱桥',
    description: '看到右侧的桥后，从这里过桥。',
    photo: GUIDE_IMAGE_BASE_URL + 'parking-walk-2-7a5057a2b77eede5.jpg',
    arrow: assetDirectory + 'cross-bridge.svg',
    marker: '从右侧过桥',
  },
  {
    title: '过桥到达免费停车场',
    description: '过桥后也是离民宿最近的打车点。',
    photo: GUIDE_IMAGE_BASE_URL + 'parking-walk-3-3ee1567ca726c049.jpg',
    arrow: assetDirectory + 'arrive.svg',
    marker: '免费停车场 · 打车点',
  },
]

Page({
  onPageScroll: fadeNativeNavigation,

  data: {
    walkSteps,
    showArrivalLocation: false,
    previewIndex: -1,
  },

  /** 从交通指引2进入时显示对应地点的导航入口。 */
  onLoad(options) {
    this.setData({ showArrivalLocation: options.from === 'traffic-guide-2' })
  },

  /** 放大查看同一张实拍，保留方向箭头。 */
  onPreviewWalk(event: WechatMiniprogram.TouchEvent) {
    const index = Number(event.currentTarget.dataset.index)
    if (walkSteps[index]) this.setData({ previewIndex: index })
  },

  onClosePreview() {
    this.setData({ previewIndex: -1 })
  },
})
