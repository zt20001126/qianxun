/** 坐船路线页：展示步行实拍、上船提示和水上航线。 */
import { fadeNativeNavigation } from '../../utils/navigation-fade'
import { GUIDE_IMAGE_BASE_URL, NANXUN_GUIDE_IMAGE } from '../../config'

const guideAssets = '/packages/boat-guide/assets/'
const walkSteps = [
  {
    number: 1,
    title: '出民宿先右转',
    description: '沿图中的石板路走到尽头，再右拐。',
    marker: '到头右拐',
    photo: GUIDE_IMAGE_BASE_URL + 'boat-walk-1-03993c69ed608508.jpg',
    arrow: guideAssets + 'walk-turn.svg',
  },
  {
    number: 2,
    title: '右拐后继续直走',
    description: '沿这段街道向前，一直走到花满楼。',
    marker: '继续直走',
    photo: GUIDE_IMAGE_BASE_URL + 'boat-walk-2-0c6c82290152cdb0.jpg',
    arrow: guideAssets + 'walk-straight.svg',
  },
  {
    number: 3,
    title: '花满楼左侧上船',
    description: '到花满楼左侧的木结构建筑下乘船。',
    marker: '在木结构建筑下上船',
    photo: GUIDE_IMAGE_BASE_URL + 'boat-walk-3-58e9ab6a34d4642d.jpg',
    arrow: guideAssets + 'walk-board.svg',
  },
]

Page({
  onPageScroll: fadeNativeNavigation,

  data: {
    walkSteps,
    showArrivalLocation: false,
    routeMap: NANXUN_GUIDE_IMAGE,
    preview: null as (typeof walkSteps)[number] | null,
    mapPreviewVisible: false,
  },

  /** 从交通指引2进入时显示对应地点的导航入口。 */
  onLoad(options) {
    this.setData({ showArrivalLocation: options.from === 'traffic-guide-2' })
  },

  /** 打开实拍原图，保留箭头及上船位置标注。 */
  onPreviewWalk(event: WechatMiniprogram.TouchEvent) {
    const step = walkSteps[Number(event.currentTarget.dataset.index)]
    if (step) this.setData({ preview: step })
  },

  /** 完整地图支持手势放大和拖动。 */
  onPreviewMap() {
    this.setData({ mapPreviewVisible: true })
  },

  onClosePreview() {
    this.setData({ preview: null, mapPreviewVisible: false })
  },
})
