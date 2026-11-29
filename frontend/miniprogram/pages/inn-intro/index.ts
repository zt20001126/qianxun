/** 芊浔民宿介绍页：展示民宿特色、周边信息和到店指引。 */
import { STORE_CONTACT_PHONE, STORE_CONTACT_PHONE_LABEL } from '../../config'

/** 门店导航信息，经纬度采用携程门店地图提供的高德 GCJ-02 坐标。 */
const INN_LOCATION = {
  name: '芊浔民舍（百间楼店）',
  address: '南浔区宝善街167-3',
  latitude: 30.881642,
  longitude: 120.429176,
}

Page({
  data: {
    location: INN_LOCATION,
    contactPhone: STORE_CONTACT_PHONE,
    contactPhoneLabel: STORE_CONTACT_PHONE_LABEL,
  },

  onViewRoomsTap() {
    wx.navigateTo({ url: '/pages/rooms/index' })
  },

  /** 打开微信内置地图查看门店位置。 */
  onOpenLocationTap() {
    wx.openLocation({
      ...INN_LOCATION,
      fail: () => wx.showToast({ title: '地图打开失败，可复制地址', icon: 'none' }),
    })
  },

  onAddressTap() {
    wx.setClipboardData({
      data: INN_LOCATION.address,
      success: () => wx.showToast({ title: '地址已复制', icon: 'success' }),
    })
  },

  onCallTap() {
    wx.makePhoneCall({ phoneNumber: this.data.contactPhone })
  },
})
