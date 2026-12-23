import { ARRIVAL_LOCATIONS, previewGuideMap } from '../../utils/arrival-locations'
import { trafficShare } from '../../utils/share'
import { tourLandmarks } from './tour-landmarks'
import { tourRoutes } from './tour-routes'

/** 原生图钉与详情页共用目的地坐标，气泡错开以便在总览比例下点击。 */
const destinations = [
  { id: 1, place: 'inn', label: '民宿位置', anchorX: -22, anchorY: -14, url: '/packages/traffic-guide-2/inn' },
  { id: 2, place: 'parking', label: '停车场', anchorX: -24, anchorY: 30, url: '/packages/parking-guide/index?from=traffic-guide-2' },
  { id: 3, place: 'boarding', label: '乘船位置', anchorX: 48, anchorY: -6, url: '/packages/boat-guide/index?from=traffic-guide-2' },
] as const

const destinationMarkers = destinations.map(({ id, place, label, anchorX, anchorY }) => {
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

// 导览地标使用小图钉，与可打开详情的三个地点区分。
const landmarkMarkers = tourLandmarks.map(({ name, latitude, longitude, anchorX, anchorY }, index) => ({
  id: 100 + index,
  latitude,
  longitude,
  iconPath: '/assets/icons/arrival-map-marker.png',
  width: 9,
  height: 11,
  callout: {
    content: name,
    display: 'ALWAYS',
    color: '#512a18',
    bgColor: '#fffcf9',
    borderRadius: 4,
    fontSize: 11,
    padding: 3,
    anchorX,
    anchorY,
  },
}))

const markers = [...destinationMarkers, ...landmarkMarkers]
const visiblePoints = [
  ...markers.map(({ latitude, longitude }) => ({ latitude, longitude })),
  ...tourRoutes.flatMap(route => route.points),
]

Page({
  ...trafficShare,
  previewGuideMap,
  data: {
    center: { latitude: 30.8755, longitude: 120.4332 },
    markers,
    tourRoutes,
    locating: false,
    showLocation: false,
  },

  onReady() {
    this.onResetOverview()
  },

  /** 首次进入和点击总览时，恢复到容纳两条路线和全部标注的视野。 */
  onResetOverview() {
    wx.createMapContext('tour-map').includePoints({
      points: visiblePoints,
      padding: [56, 60, 48, 60],
    })
  },

  /** 用户主动请求定位后，显示原生定位蓝点并将地图移到当前位置。 */
  onLocateMe() {
    if (this.data.locating) return
    this.setData({ locating: true })
    wx.getLocation({
      type: 'gcj02',
      success: ({ latitude, longitude }) => {
        this.setData({ showLocation: true }, () => {
          wx.createMapContext('tour-map').moveToLocation({ latitude, longitude })
        })
      },
      fail: () => {
        wx.getSetting({
          success: ({ authSetting }) => {
            if (authSetting['scope.userLocation'] !== false) {
              wx.showToast({ title: '暂时无法定位，请重试', icon: 'none' })
              return
            }
            wx.showModal({
              title: '需要位置权限',
              content: '允许使用位置后，即可在地图上看到你所在的位置。',
              confirmText: '去设置',
              success: ({ confirm }) => {
                if (!confirm) return
                wx.openSetting({
                  success: ({ authSetting }) => {
                    if (authSetting['scope.userLocation']) this.onLocateMe()
                  },
                })
              },
            })
          },
          fail: () => wx.showToast({ title: '暂时无法定位，请重试', icon: 'none' }),
        })
      },
      complete: () => this.setData({ locating: false }),
    })
  },

  /** 只有民宿、停车场和乘船点的图钉及气泡可打开详情。 */
  onDestinationTap(event: WechatMiniprogram.CustomEvent<{ markerId: number }>) {
    const destination = destinations.find(item => item.id === event.detail.markerId)
    if (destination) wx.navigateTo({ url: destination.url })
  },
})
