import { ARRIVAL_LOCATIONS, previewGuideMap } from '../../utils/arrival-locations'

/** 展示到店目的地，并将该地点交给微信地图。 */
Component({
  properties: {
    place: { type: String, value: '' },
  },

  data: {
    locations: ARRIVAL_LOCATIONS,
    markers: [] as { id: number; latitude: number; longitude: number; iconPath: string; width: number; height: number }[],
  },
  observers: {
    /** 地图预览和导航按钮使用同一处目的地点位。 */
    place(place: keyof typeof ARRIVAL_LOCATIONS) {
      const location = ARRIVAL_LOCATIONS[place]
      this.setData({ markers: location ? [{
        id: 1,
        latitude: location.latitude,
        longitude: location.longitude,
        iconPath: '/assets/icons/arrival-map-marker.png',
        width: 26,
        height: 32,
      }] : [] })
    },
  },

  methods: {
    previewGuideMap,
    onOpenMap() {
      const place = this.data.place as keyof typeof ARRIVAL_LOCATIONS
      const location = ARRIVAL_LOCATIONS[place]
      if (!location) return

      wx.openLocation({
        ...location,
        fail: () => wx.showToast({ title: '地图打开失败，请重试', icon: 'none' }),
      })
    },
  },
})
