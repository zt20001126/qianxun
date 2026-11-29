import { ARRIVAL_LOCATIONS } from '../../utils/arrival-locations'
import { fadeNativeNavigation } from '../../utils/navigation-fade'
import { tourRoutes } from './tour-routes'

/** 原生图钉与详情页共用目的地坐标，气泡错开以便在总览比例下点击。 */
const destinations = [
  { id: 1, place: 'inn', label: '民宿位置', anchorX: -22, anchorY: -14, url: '/packages/traffic-guide-2/inn' },
  { id: 2, place: 'parking', label: '停车场', anchorX: -24, anchorY: 30, url: '/packages/parking-guide/index?from=traffic-guide-2' },
  { id: 3, place: 'boarding', label: '乘船位置', anchorX: 48, anchorY: -6, url: '/packages/boat-guide/index?from=traffic-guide-2' },
] as const

const markers = destinations.map(({ id, place, label, anchorX, anchorY }) => {
  const { latitude, longitude } = ARRIVAL_LOCATIONS[place]
  return {
    id,
    latitude,
    longitude,
    iconPath: '/assets/icons/arrival-map-marker.png',
    width: 18,
    height: 22,
    callout: {
      content: label,
      display: 'ALWAYS',
      color: place === 'boarding' ? '#265e77' : '#512a18',
      bgColor: '#fffcf9',
      borderColor: '#dfcbb8',
      borderWidth: 1,
      borderRadius: 8,
      fontSize: 13,
      padding: 8,
      anchorX,
      anchorY,
    },
  }
})

const visiblePoints = [
  ...markers.map(({ latitude, longitude }) => ({ latitude, longitude })),
  ...tourRoutes.flatMap(route => route.points),
]

// 初始视野在北侧多留空间，确保三个地点气泡也在地图内。
const latitudes = visiblePoints.map(point => point.latitude)
const longitudes = visiblePoints.map(point => point.longitude)
const overviewBounds = [
  {
    latitude: Math.max(...latitudes) + 0.0034,
    longitude: Math.min(...longitudes) - 0.0008,
  },
  {
    latitude: Math.min(...latitudes) - 0.0015,
    longitude: Math.max(...longitudes) + 0.0008,
  },
]

Page({
  onPageScroll: fadeNativeNavigation,

  data: {
    center: { latitude: 30.8755, longitude: 120.4332 },
    markers,
    tourRoutes,
  },

  /** 地图就绪后按两条路线和三个地点共同确定初始视野。 */
  onReady() {
    wx.createMapContext('tour-map').includePoints({
      points: [...visiblePoints, ...overviewBounds],
    })
  },

  /** 点击图钉或名称气泡时打开对应的实拍与导航详情。 */
  onDestinationTap(event: WechatMiniprogram.CustomEvent<{ markerId: number }>) {
    const destination = destinations.find(item => item.id === event.detail.markerId)
    if (destination) wx.navigateTo({ url: destination.url })
  },
})
