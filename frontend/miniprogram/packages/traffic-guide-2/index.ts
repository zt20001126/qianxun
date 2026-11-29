/** 三个可点击标签按导览地图完整画框定位，与底图引导线对齐。 */
import { fadeNativeNavigation } from '../../utils/navigation-fade'
const markers = [
  { id: 'inn', label: '民宿位置', icon: 'home', x: 36.71, y: 7.98, url: '/packages/traffic-guide-2/inn' },
  { id: 'parking', label: '停车场', icon: 'parking', x: 19.11, y: 28.17, url: '/packages/parking-guide/index?from=traffic-guide-2' },
  { id: 'boarding', label: '乘船位置', icon: 'boat', x: 63.65, y: 15.02, url: '/packages/boat-guide/index?from=traffic-guide-2' },
]

Page({
  onPageScroll: fadeNativeNavigation,

  data: { markers, mapSrc: '/packages/traffic-guide-2/assets/nanxun-tour-overview.png' },
})
