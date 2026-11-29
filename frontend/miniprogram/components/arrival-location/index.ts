import { ARRIVAL_LOCATIONS } from '../../utils/arrival-locations'

/** 展示到店目的地，并将该地点交给微信地图。 */
Component({
  properties: {
    place: { type: String, value: '' },
  },

  data: {
    locations: ARRIVAL_LOCATIONS,
  },

  methods: {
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
